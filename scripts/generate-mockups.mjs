#!/usr/bin/env node
/**
 * Put a real Tabbied pattern onto a real-looking object.
 *
 * The flow is render-then-EDIT, not text-to-image:
 *
 *   packages/tabbied/patterns/<design>.json
 *      -  scripts/render-pattern.mjs (headless Chromium)
 *      ▼
 *   generated-images/refs/<id>-ref.png     <- the actual pattern, exact pixels
 *      -  /v1/images/edits, through the Batch API (the ref is the input image)
 *      ▼
 *   generated-images/mockups/<id>.png      <- the object wearing the pattern
 *
 * Why the edits endpoint and not a text prompt: the model cannot execute
 * css-doodle, so describing the pattern in words yields something that merely
 * resembles ours. Handing it the rendered pixels is the only way the geometry
 * in the mockup is our geometry. The model still REDRAWS what it is given, so
 * expect a faithful impression rather than a pixel match; §"Fidelity tiers" in
 * docs/pattern-mockups.md covers when to composite exactly instead.
 *
 * Generate through the Batch API (submit, status, download; half the price) unless
 * told otherwise; `sync` is the exception.
 *
 * Usage:
 *   OPENAI_API_KEY=sk-... node scripts/generate-mockups.mjs <command> [options]
 *
 * Commands:
 *   refs       render the pattern references and stop (no API calls, free)
 *   submit     render any missing reference, then send the edits as a batch
 *   status     show batch status (--batch <id>, or the batch last submitted)
 *   download   download a completed batch's mockups into --out
 *   sync       edit immediately at twice the price, one request per mockup
 *              (bounded concurrency); only when asked for
 *
 * Options:
 *   --only <id[,id..]>  Only these mockup ids
 *   --out <dir>         Output directory (default: ./generated-images/mockups)
 *   --quality <q>       low | medium | high (default: the JSON's meta.defaults, low)
 *   --fidelity <f>      Send input_fidelity (gpt-image-1 only; gpt-image-2
 *                       rejects it with invalid_input_fidelity_model)
 *   --batch <id>        Target batch id for status / download
 *   --concurrency <n>   `sync` parallel requests (default: 2)
 *   --force             Render and edit again what already exists; a batch submitted
 *                       with it overwrites when it is downloaded
 *   -h, --help          Show this help
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  api, decodeImage, downloadBatches, notYetGenerated, printBatchStatus, requireKey, submitBatches,
} from './lib/openai-batch.mjs';
import { renderPattern } from './render-pattern.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DATA_FILE = join(ROOT, 'data', 'mockup-prompts.json');
const REF_DIR = join(ROOT, 'generated-images', 'refs');
// Not interchangeable: a batch wants the absolute path, api() the one after /v1.
const EDITS_ENDPOINT = '/v1/images/edits';
const EDITS_PATH = '/images/edits';
const BATCH_SIZE = 100;

const COMMANDS = new Set(['refs', 'submit', 'status', 'download', 'sync']);

function parseArgs(argv) {
  const o = { command: null, only: null, out: join(ROOT, 'generated-images', 'mockups'), quality: null,
              fidelity: null, batch: null, concurrency: 2, force: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const next = () => argv[++i];
    switch (argv[i]) {
      case '--only': o.only = next().split(',').map((s) => s.trim()).filter(Boolean); break;
      case '--out': o.out = resolve(next()); break;
      case '--quality': o.quality = next(); break;
      case '--fidelity': o.fidelity = next(); break;
      case '--batch': o.batch = next(); break;
      case '--concurrency': o.concurrency = Math.max(1, Number(next()) || 2); break;
      case '--force': o.force = true; break;
      case '-h': case '--help': o.help = true; break;
      default:
        if (o.command === null && COMMANDS.has(argv[i])) o.command = argv[i];
        else { console.error(`Unknown argument: ${argv[i]}`); process.exit(1); }
    }
  }
  return o;
}

function printHelp() {
  const src = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  console.log(src.slice(src.indexOf('/**'), src.indexOf('*/') + 2).replace(/^\/\*\*?|\*\/$|^ \* ?/gm, '').trim());
}

/**
 * The instruction that does the work. Everything before the fidelity clause is
 * ordinary scene direction; the fidelity clause is what stops the model
 * treating the reference as loose inspiration.
 */
function buildPrompt(m) {
  return [
    `A product photograph of ${m.subject}.`,
    'The pattern in the provided image is the printed design on it:',
    'reproduce that pattern faithfully, keeping its exact colors, geometry and',
    'proportions, wrapped naturally over the surface with the scene\'s own',
    'lighting, perspective and any folds or curvature.',
    'Nothing else in the frame carries the pattern.',
    'No text, letters, numbers, or logos.',
  ].join(' ');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Everything an edit sends but the reference image, whichever way it is sent. */
function editFields(m, opts, model, defaults) {
  return {
    model,
    prompt: buildPrompt(m),
    size: m.size ?? defaults.size ?? '1024x1024',
    quality: opts.quality ?? m.quality ?? defaults.quality ?? 'low',
    // Every image this repo generates is on a transparent background (see
    // docs/image-pipeline.md); the default png output carries the alpha.
    background: 'transparent',
    n: 1,
    ...(opts.fidelity ? { input_fidelity: opts.fidelity } : {}),
  };
}

const refPath = (m) => join(REF_DIR, `${m.id}-ref.png`);

/** A batch line is JSON, so the reference travels inline as a data URL. */
const batchBody = (m, fields) => ({
  ...fields,
  images: [{ image_url: `data:image/png;base64,${readFileSync(refPath(m)).toString('base64')}` }],
});

/**
 * One synchronous edit, a multipart upload. Deliberately NOT retried: a silent
 * re-send of paid work would double the bill. A failure is reported and the run
 * carries on.
 */
async function editImage(m, fields, key) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, String(value));
  form.append('image', new Blob([readFileSync(refPath(m))], { type: 'image/png' }), 'reference.png');
  return decodeImage(await (await api(EDITS_PATH, { method: 'POST', key, form })).json());
}

/** Free, deterministic, and worth eyeballing before spending anything on the edit. */
async function renderReferences(list, opts) {
  console.log(`Rendering ${list.length} pattern reference(s)...`);
  mkdirSync(REF_DIR, { recursive: true });
  for (const m of list) {
    const out = refPath(m);
    if (!opts.force && existsSync(out)) { console.log(`  - ${m.id} ref exists`); continue; }
    const a = m.pattern;
    await renderPattern({ design: a.design, out, palette: a.palette ?? null, seed: a.seed ?? m.id,
                          width: a.width ?? 1024, height: a.height ?? 1024, fit: a.fit ?? 'grid',
                          cell: a.cell ?? null, scale: 2 });
    console.log(`  ok ${m.id}-ref.png (${a.design})`);
  }
}

async function cmdSync(todo, opts, fieldsOf, key) {
  mkdirSync(opts.out, { recursive: true });
  let i = 0, ok = 0, failed = 0;
  async function worker() {
    while (i < todo.length) {
      const m = todo[i++];
      try {
        const buf = await editImage(m, fieldsOf(m), key);
        writeFileSync(join(opts.out, `${m.id}.png`), buf);
        ok++; console.log(`  ok ${m.id}.png (${(buf.length / 1e6).toFixed(2)}MB)`);
      } catch (err) { failed++; console.error(`  failed ${m.id}: ${err.message}`); }
      await sleep(250);
    }
  }
  await Promise.all(Array.from({ length: Math.min(opts.concurrency, todo.length) }, worker));
  console.log(`\nDone: ${ok} generated, ${failed} failed. Output in ${opts.out}`);
  if (failed) process.exitCode = 1;
}

const COMPARE = 'Compare each against its reference before promoting (docs/pattern-mockups.md).';

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.command) return printHelp();

  if (opts.command === 'status') return printBatchStatus({ ...opts, key: requireKey() });
  if (opts.command === 'download') {
    await downloadBatches({ ...opts, ext: 'png', key: requireKey() });
    return console.log(COMPARE);
  }

  const data = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
  const model = data.meta?.model ?? 'gpt-image-2.6-flare';
  const defaults = data.meta?.defaults ?? {};
  let list = data.mockups;
  if (opts.only) list = list.filter((m) => opts.only.includes(m.id));
  if (!list.length) { console.error('No mockups matched.'); process.exit(1); }

  if (opts.command === 'refs') {
    await renderReferences(list, opts);
    return console.log(`\nReferences in ${REF_DIR}. Review them, then submit.`);
  }

  const key = requireKey();
  const todo = notYetGenerated(list, { ...opts, ext: 'png' });
  if (!todo.length) return console.log('Nothing to generate.');
  await renderReferences(todo, opts);

  console.log(`\nEditing ${todo.length} mockup(s) · ${model}` +
    (opts.fidelity ? ` · input_fidelity ${opts.fidelity}` : ''));
  const fieldsOf = (m) => editFields(m, opts, model, defaults);
  if (opts.command === 'sync') {
    await cmdSync(todo, opts, fieldsOf, key);
    return console.log(COMPARE);
  }
  await submitBatches(
    todo.map((m) => ({ id: m.id, body: batchBody(m, fieldsOf(m)) })),
    { endpoint: EDITS_ENDPOINT, model, out: opts.out, batchSize: BATCH_SIZE, force: opts.force, key },
  );
  console.log(`\nTrack with:  node scripts/generate-mockups.mjs status --out ${opts.out}`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch((err) => { console.error(err.message || err); process.exit(1); });
}
