#!/usr/bin/env node
// Generates a film's cut-outs with the GPT Image API and promotes them to
// public/images/<film>/<id>.webp, where the film reads them with staticFile().
//
// Every image is requested from the model the film's JSON names
// (gpt-image-2.6-flare) on a transparent background (`background:
// "transparent"`, which it honors with a real alpha channel) at
// `quality: "low"`. They are drawn in black and white on purpose: the video
// tints each one with the palette of the scene it sits in (see
// src/components/Tinted.tsx), so one file serves every palette.
//
// Generate through the Batch API (submit, status, download; half the price,
// up to 24 hours) unless told otherwise; `sync` is the exception.
//
// Usage:
//   OPENAI_API_KEY=sk-... node scripts/generate-images.mjs <film> <command> [--only id,id] [--force]
//
// Commands:
//   submit     send the film's missing pictures as one batch
//   status     show how far that batch is
//   download   fetch the finished batch and promote its pictures
//   sync       generate the missing pictures now, at twice the price, and
//              promote; only when asked for
//   promote    promote the raw PNGs already here again (no API calls)
//
// <film> names scripts/prompts/<film>.json. The raw PNGs are kept in
// generated/<film>/ (gitignored), beside batch.json, the batch last submitted,
// so a promotion can be redone without paying for the image again; --force
// asks the API for a picture that is already there.
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const [film, command, ...args] = process.argv.slice(2);
const COMMANDS = ['submit', 'status', 'download', 'sync', 'promote'];

if (!film || film.startsWith('-') || !COMMANDS.includes(command)) {
  console.error(
    `Usage: node scripts/generate-images.mjs <film> <${COMMANDS.join('|')}> [--only id,id] [--force]`
  );
  process.exit(1);
}

const spec = JSON.parse(await readFile(path.join(here, 'prompts', `${film}.json`), 'utf8'));
const rawDir = path.join(root, 'generated', film);
const outDir = path.join(root, 'public/images', film);

const force = args.includes('--force');
const onlyIndex = args.indexOf('--only');
const only = onlyIndex >= 0 ? new Set(args[onlyIndex + 1].split(',')) : null;

const key = process.env.OPENAI_API_KEY ?? process.env.AI_API_KEY;
const base = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1';

const batchFile = path.join(rawDir, 'batch.json');

const exists = (file) => access(file).then(() => true, () => false);
const rawFile = (id) => path.join(rawDir, `${id}.png`);
const promotedFile = (id) => path.join(outDir, `${id}.webp`);

const requestBody = (image) => ({
  model: spec.model,
  prompt: `${image.subject} ${spec.style}`,
  size: image.size,
  quality: spec.quality,
  background: 'transparent',
  output_format: 'png',
  n: 1,
});

// Never retried: a second POST would pay for the same pictures twice.
async function api(route, { json, form } = {}) {
  if (!key) throw new Error('Set OPENAI_API_KEY to generate images.');
  const response = await fetch(`${base}${route}`, {
    method: json || form ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${key}`,
      ...(json ? { 'Content-Type': 'application/json' } : {}),
    },
    body: json ? JSON.stringify(json) : form,
  });
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
  return response;
}

async function savePicture(id, body) {
  const b64 = body?.data?.[0]?.b64_json;
  if (!b64) throw new Error('the response holds no image');
  await writeFile(rawFile(id), Buffer.from(b64, 'base64'));
}

// A cut-out with no transparent pixels is what a silently ignored
// `background` parameter looks like, and it would draw as a white box over
// the pattern. Refuse it rather than promote it.
//
// The opposite failure is a subject drawn see-through: the model sometimes
// paints soft fur as half-transparent, and the pattern then shows through the
// animal. A clean cut-out keeps partial alpha to its edges (a few percent of
// the pixels); the first marmot pup had 39%, and rewording the prompt ("fur
// drawn in solid black ink ... with a firm outline") brought it to 2%.
async function alphaShares(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let clear = 0;
  let partial = 0;
  for (let i = info.channels - 1; i < data.length; i += info.channels) {
    if (data[i] < 8) clear++;
    else if (data[i] < 235) partial++;
  }
  const pixels = info.width * info.height;
  return { clear: clear / pixels, partial: partial / pixels };
}

async function promote(image, png) {
  const { clear: share, partial } = await alphaShares(png);
  if (share < 0.05) {
    throw new Error(`${image.id}: only ${(share * 100).toFixed(1)}% transparent; not a cut-out`);
  }
  if (partial > 0.2) {
    console.warn(
      `${image.id}: note: ${(partial * 100).toFixed(0)}% of its pixels are half-transparent, so the ` +
        `subject may be see-through; look at it over a pattern, and if so reword the prompt and --force it`
    );
  }

  const out = promotedFile(image.id);
  const trimmed = await sharp(png).trim({ threshold: 1 }).toBuffer();
  await sharp(trimmed).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(out);
  const { width, height } = await sharp(out).metadata();
  console.log(`${image.id}: ${width}x${height}, ${(share * 100).toFixed(0)}% transparent -> ${path.relative(root, out)}`);
}

async function submit(images) {
  const form = new FormData();
  const lines = images.map((image) =>
    JSON.stringify({
      custom_id: image.id,
      method: 'POST',
      url: '/v1/images/generations',
      body: requestBody(image),
    })
  );
  form.append('purpose', 'batch');
  form.append('file', new Blob([lines.join('\n')], { type: 'application/jsonl' }), `${film}.jsonl`);
  const file = await (await api('/files', { form })).json();

  const batch = await (
    await api('/batches', {
      json: {
        input_file_id: file.id,
        endpoint: '/v1/images/generations',
        completion_window: '24h',
      },
    })
  ).json();
  await writeFile(batchFile, JSON.stringify({ id: batch.id, force }, null, 2));
  console.log(`${film}: ${images.length} picture(s) submitted as ${batch.id}`);
}

async function lastBatch() {
  if (!(await exists(batchFile))) {
    throw new Error(`${film}: no batch submitted from here (${path.relative(root, batchFile)})`);
  }
  const saved = JSON.parse(await readFile(batchFile, 'utf8'));
  const batch = await (await api(`/batches/${saved.id}`)).json();
  const { completed = 0, total = '?', failed = 0 } = batch.request_counts ?? {};
  console.log(`${batch.id}: ${batch.status}, ${completed}/${total} done, ${failed} failed`);
  // A batch refused at validation says why only here.
  for (const error of batch.errors?.data ?? []) console.error(error.message);
  return { batch, force: force || saved.force };
}

// Saves the batch's pictures and returns the ids it saved. An expired batch
// still hands over the ones it finished (and billed).
async function download() {
  const { batch, force: overwrite } = await lastBatch();
  const saved = [];
  for (const id of [batch.error_file_id, batch.output_file_id].filter(Boolean)) {
    const rows = (await (await api(`/files/${id}/content`)).text()).split('\n').filter(Boolean);
    for (const row of rows.map((line) => JSON.parse(line))) {
      try {
        if (row.error || row.response?.status_code !== 200) {
          throw new Error(row.error?.message ?? row.response?.body?.error?.message ?? 'failed');
        }
        if (!overwrite && (await exists(rawFile(row.custom_id)))) continue;
        await savePicture(row.custom_id, row.response.body);
        saved.push(row.custom_id);
      } catch (error) {
        console.error(`${row.custom_id}: ${error.message}`);
        process.exitCode = 1;
      }
    }
  }
  return saved;
}

async function sync(images) {
  await each(images, async (image) => {
    const started = Date.now();
    const response = await api('/images/generations', { json: requestBody(image) });
    await savePicture(image.id, await response.json());
    console.log(`${image.id}: generated in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  });
}

// Runs every image and reports the ones that fail, rather than stopping at the first.
async function each(images, work) {
  const results = await Promise.allSettled(images.map(work));
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') return;
    console.error(`${images[i].id}: ${result.reason.message.replace(`${images[i].id}: `, '')}`);
    process.exitCode = 1;
  });
}

async function promoteAll(images) {
  await each(images, async (image) => {
    if (await exists(rawFile(image.id))) await promote(image, await readFile(rawFile(image.id)));
  });
}

async function main() {
  await mkdir(rawDir, { recursive: true });
  await mkdir(outDir, { recursive: true });

  const chosen = spec.images.filter((image) => !only || only.has(image.id));

  if (command === 'status') return lastBatch();
  if (command === 'promote') return promoteAll(chosen);
  if (command === 'download') {
    const saved = await download();
    return promoteAll(chosen.filter((image) => saved.includes(image.id)));
  }

  // The raw PNGs are gitignored, so in a fresh clone only the promoted picture
  // says that an image was already made and paid for.
  const missing = [];
  for (const image of chosen) {
    const made = (await exists(rawFile(image.id))) || (await exists(promotedFile(image.id)));
    if (force || !made) missing.push(image);
  }
  if (command === 'submit') {
    if (missing.length === 0) return console.log(`${film}: nothing to generate`);
    return submit(missing);
  }
  await sync(missing);
  return promoteAll(chosen);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
