#!/usr/bin/env node
/**
 * Generate images with OpenAI's GPT Image 2.6 (meta.model in data/image-prompts.json),
 * from data/image-prompts.json.
 *
 * Every request is sent with background "transparent" (the rule for every image this
 * repo generates, alongside quality "low"; see docs/image-pipeline.md). Size and quality
 * are resolved per prompt (prompt -> set -> project -> defaults); the CLI flags are
 * overrides, not defaults.
 *
 * Generate through the Batch API (submit, status, download; half the price) unless
 * told otherwise; `sync` is the exception. The batch steps are scripts/lib/openai-batch.mjs.
 *
 * Usage:
 *   OPENAI_API_KEY=sk-... node scripts/generate-images.mjs <command> [options]
 *
 * Commands:
 *   dry-run    print the rendered prompts, targets and projected cost; no API calls
 *   submit     upload the JSONL batches and create them; prints the ids
 *   status     show batch status (--batch <id>, or every batch last submitted)
 *   download   download completed batches' images into --out
 *   sync       generate immediately at twice the price, one request per prompt
 *              (bounded concurrency); only when asked for
 *
 * Options:
 *   --project <id>       Only this project
 *   --only <id[,id...]>  Only these prompt ids
 *   --slot <name>        Only this slot
 *   --out <dir>          Output directory (default: ./generated-images)
 *   --size <WxH>         OVERRIDE every entry's size (1536x1024|1024x1536|1024x1024)
 *   --quality <q>        OVERRIDE every entry's quality (low|medium|high)
 *   --output-format <f>  png | webp | jpeg (default: png)
 *   --model <name>       Override the model (default: JSON meta.model)
 *   --batch-size <n>     Prompts per batch job (default: 100)
 *   --batch <id>         Target batch id for status / download
 *   --concurrency <n>    `sync` parallel requests (default: 3)
 *   --force              Overwrite existing images (default: skip present); a batch
 *                        submitted with it overwrites when it is downloaded
 *   -h, --help           Show this help
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  api, decodeImage, downloadBatches, notYetGenerated, printBatchStatus, requireKey, submitBatches,
} from "./lib/openai-batch.mjs";
import { loadPromptData, selectPrompts } from "./lib/prompts.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DATA_FILE = join(ROOT, "data", "image-prompts.json");
// Not interchangeable: the Batch API's JSONL and create call want the absolute
// path, while api() prepends the base URL (already ending in /v1).
const IMAGES_ENDPOINT = "/v1/images/generations";
const IMAGES_PATH = "/images/generations";

const COMMANDS = new Set(["dry-run", "submit", "status", "download", "sync"]);
const SIZES = new Set(["1536x1024", "1024x1536", "1024x1024"]);
const QUALITIES = new Set(["low", "medium", "high"]); // "auto" excluded on purpose

function parseArgs(argv) {
  const opts = {
    command: null, project: null, only: null, slot: null,
    out: join(process.cwd(), "generated-images"),
    size: null, quality: null, outputFormat: "png", model: null,
    batchSize: 100, batch: null, concurrency: 3, force: false, help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    switch (a) {
      case "--project": opts.project = next(); break;
      case "--only": opts.only = next().split(",").map((s) => s.trim()).filter(Boolean); break;
      case "--slot": opts.slot = next(); break;
      case "--out": opts.out = next(); break;
      case "--size": opts.size = next(); break;
      case "--quality": opts.quality = next(); break;
      case "--output-format": opts.outputFormat = next(); break;
      case "--model": opts.model = next(); break;
      case "--batch-size": opts.batchSize = Math.max(1, Number(next()) || 100); break;
      case "--batch": opts.batch = next(); break;
      case "--concurrency": opts.concurrency = Math.max(1, Number(next()) || 1); break;
      case "--force": opts.force = true; break;
      case "-h": case "--help": opts.help = true; break;
      default:
        if (!a.startsWith("-") && opts.command === null && COMMANDS.has(a)) opts.command = a;
        else { console.error(`Unknown argument: ${a}`); process.exit(1); }
    }
  }
  return opts;
}

function printHelp() {
  const src = readFileSync(fileURLToPath(import.meta.url), "utf8");
  console.log(src.slice(src.indexOf("/**"), src.indexOf("*/") + 2).replace(/^\/\*\*?|\*\/$|^ \* ?/gm, "").trim());
}

// -- Cost estimation ---------------------------------------------------------
// Image output tokens per request. gpt-image-2.6-* bills about four times the models
// before it at `low`, measured on gpt-image-2.6-flare on 2026-11-05; only `low` is
// measured, the tier everything ships at. A batch bills the same tokens (2026-12-25).
const GPT_IMAGE_2_6 = /^gpt-image-2\.6(?:-|$)/;
const COST_TOKENS_2_6 = { "1024x1024/low": 824, "1536x1024/low": 664, "1024x1536/low": 664 };
// Measured against gpt-image-2 on 2026-07-28. 1024x1536 is assumed equal to
// 1536x1024 (same pixel count).
const COST_TOKENS = {
  "1024x1024/low": 196, "1024x1024/medium": 1372, "1024x1024/high": 5488,
  "1536x1024/low": 158, "1536x1024/medium": 1372, "1536x1024/high": 5488,
  "1024x1536/low": 158, "1024x1536/medium": 1372, "1024x1536/high": 5488,
};
const USD_PER_MTOK = { batch: 15, sync: 30 };

const sizeOf = (e, opts) => opts.size || e.size;
const qualityOf = (e, opts) => opts.quality || e.quality;

function describeCost(entries, opts, mode, model) {
  const table = GPT_IMAGE_2_6.test(model) ? COST_TOKENS_2_6 : COST_TOKENS;
  let tokens = 0;
  for (const e of entries) {
    const t = table[`${sizeOf(e, opts)}/${qualityOf(e, opts)}`];
    if (t === undefined) return `cost not estimable for ${sizeOf(e, opts)}/${qualityOf(e, opts)}`;
    tokens += t;
  }
  return `~$${((tokens * USD_PER_MTOK[mode]) / 1e6).toFixed(2)} projected (${mode} pricing)`;
}

const outputExt = (opts) => (opts.outputFormat === "jpeg" ? "jpg" : opts.outputFormat);

function requestBody(e, opts, model) {
  // Every image is requested on a transparent background, a scene included; the
  // alpha needs png (the default) or webp. `cutout` decides what promotion does
  // with the result, not the request. See docs/image-pipeline.md.
  const body = {
    model, prompt: e.prompt, size: sizeOf(e, opts), quality: qualityOf(e, opts),
    background: "transparent", n: 1,
  };
  if (opts.outputFormat !== "png") body.output_format = opts.outputFormat;
  return body;
}

// -- Commands ----------------------------------------------------------------
function cmdDryRun(entries, opts, model) {
  const ext = outputExt(opts);
  console.log(
    `[dry-run] ${entries.length} prompt(s) · model ${model} · ${Math.ceil(entries.length / opts.batchSize)} batch job(s)\n` +
      `          ${describeCost(entries, opts, "batch", model)}\n`,
  );
  for (const e of entries) {
    console.log(
      `-- ${e.id}.${ext}  (${e.project}${e.slot ? `/${e.slot}` : ""} · ` +
        `${sizeOf(e, opts)} · ${qualityOf(e, opts)} · ${e.cutout ? "cutout" : "full-bleed"})`,
    );
    console.log(e.prompt.replace(/^/gm, "   "));
    console.log();
  }
}

async function cmdSubmit(entries, opts, model, key) {
  await submitBatches(
    entries.map((e) => ({ id: e.id, body: requestBody(e, opts, model) })),
    { endpoint: IMAGES_ENDPOINT, model, out: opts.out, batchSize: opts.batchSize, force: opts.force, key },
  );
  console.log(`\nTrack with:  node scripts/generate-images.mjs status --out ${opts.out}`);
}

async function cmdSync(entries, opts, model, key) {
  mkdirSync(opts.out, { recursive: true });
  const ext = outputExt(opts);

  let i = 0, ok = 0, failed = 0;
  async function worker() {
    while (i < entries.length) {
      const e = entries[i++];
      try {
        const res = await api(IMAGES_PATH, { method: "POST", key, json: requestBody(e, opts, model) });
        writeFileSync(join(opts.out, `${e.id}.${ext}`), decodeImage(await res.json()));
        ok++; console.log(`  ok ${e.id}.${ext}`);
      } catch (err) { failed++; console.error(`  failed ${e.id}: ${err.message}`); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(opts.concurrency, entries.length) }, worker));
  console.log(`\nDone: ${ok} generated, ${failed} failed. Output in ${opts.out}`);
  if (failed) process.exitCode = 1;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.command) return printHelp();

  if (!["png", "webp", "jpeg"].includes(opts.outputFormat)) {
    console.error(`Unsupported --output-format "${opts.outputFormat}". Use png, webp, or jpeg.`); process.exit(1);
  }
  if (opts.quality && !QUALITIES.has(opts.quality)) {
    console.error(`Unsupported --quality "${opts.quality}". Use ${[...QUALITIES].join(", ")}.`); process.exit(1);
  }
  if (opts.size && !SIZES.has(opts.size)) {
    console.error(`Unsupported --size "${opts.size}". Use ${[...SIZES].join(", ")}.`); process.exit(1);
  }

  const data = loadPromptData(DATA_FILE);
  const model = opts.model || data.meta.model;

  if (opts.command === "status") return printBatchStatus({ ...opts, key: requireKey() });
  if (opts.command === "download") return downloadBatches({ ...opts, ext: outputExt(opts), key: requireKey() });

  const entries = selectPrompts(data, { only: opts.only, project: opts.project, slot: opts.slot });
  if (!entries.length) { console.error("No prompts matched the filters."); process.exit(1); }

  // Every entry's resolved size/quality must be one the API accepts.
  for (const e of entries) {
    if (!SIZES.has(sizeOf(e, opts))) throw new Error(`prompt "${e.id}": unsupported size "${sizeOf(e, opts)}"`);
    if (!QUALITIES.has(qualityOf(e, opts))) throw new Error(`prompt "${e.id}": unsupported quality "${qualityOf(e, opts)}"`);
  }

  if (opts.command === "dry-run") return cmdDryRun(entries, opts, model);

  const todo = notYetGenerated(entries, { ...opts, ext: outputExt(opts) });
  if (!todo.length) return console.log("Nothing to generate.");

  const mode = opts.command === "sync" ? "sync" : "batch";
  console.log(
    `${todo.length} prompt(s) · model ${model} · ${outputExt(opts)} · out ${opts.out}\n` +
      `${describeCost(todo, opts, mode, model)}\n`,
  );
  const key = requireKey();
  if (opts.command === "sync") return cmdSync(todo, opts, model, key);
  if (opts.command === "submit") return cmdSubmit(todo, opts, model, key);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch((err) => { console.error(err.message || err); process.exit(1); });
}
