/**
 * The OpenAI calls the image scripts share: one API helper and the Batch API's three
 * steps (submit, status, download). generate-images.mjs and generate-mockups.mjs differ
 * only in the request bodies they build, so the paid work is sent and fetched in one
 * place. (examples/remotion-explainers is a standalone project and carries its own copy.)
 *
 * The ids last submitted are kept in <out>/last-batch.json, which status and download
 * read when no --batch is given.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const API_BASE = "https://api.openai.com/v1";

export function requireKey() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) { console.error("OPENAI_API_KEY is not set."); process.exit(1); }
  return key;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

/**
 * One OpenAI API call. `retries` is opted into per call site: re-sending a
 * batch create or a generation would double the bill, so only idempotent GETs
 * pass one.
 */
export async function api(path, { method = "GET", key, json, form, retries = 0 } = {}) {
  const headers = { Authorization: `Bearer ${key}` };
  let body;
  if (json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  else if (form !== undefined) body = form; // fetch sets the multipart boundary

  for (let attempt = 0; ; attempt++) {
    let res, networkErr;
    try { res = await fetch(`${API_BASE}${path}`, { method, headers, body }); }
    catch (err) { networkErr = err; } // DNS, TLS, socket reset - retryable like a 5xx
    if (res?.ok) return res;

    const transient = networkErr !== undefined || RETRY_STATUS.has(res?.status);
    if (!transient || attempt >= retries) {
      if (networkErr) throw networkErr;
      const detail = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status} ${res.statusText}${detail ? ` - ${detail}` : ""}`);
    }
    const waitMs = Math.min(32_000, 2_000 * 2 ** attempt);
    console.error(`  ... ${method} ${path} failed; retry ${attempt + 1}/${retries} in ${waitMs / 1000}s`);
    await sleep(waitMs);
  }
}

export function decodeImage(respBody) {
  const b64 = respBody?.data?.[0]?.b64_json;
  if (!b64) throw new Error("response contained no image data (b64_json)");
  return Buffer.from(b64, "base64");
}

/** The items whose image is not in `out` yet; all of them under --force. */
export function notYetGenerated(items, { out, ext, force }) {
  return items.filter((item) => {
    if (force || !existsSync(join(out, `${item.id}.${ext}`))) return true;
    console.log(`  - skip ${item.id} (exists; use --force)`);
    return false;
  });
}

// -- Submit ------------------------------------------------------------------
// The Batch API refuses an input file over 200 MB, which a mockup's inline reference
// image can reach long before the request count does.
const MAX_INPUT_BYTES = 190e6;

function chunkLines(lines, size) {
  const chunks = [];
  let bytes = 0;
  for (const line of lines) {
    const lineBytes = Buffer.byteLength(line) + 1;
    const last = chunks.at(-1);
    if (!last || last.length >= size || bytes + lineBytes > MAX_INPUT_BYTES) {
      chunks.push([line]);
      bytes = lineBytes;
    } else {
      last.push(line);
      bytes += lineBytes;
    }
  }
  return chunks;
}

const stateFile = (out) => join(out, "last-batch.json");

async function createBatch(lines, endpoint, key) {
  const form = new FormData();
  form.append("purpose", "batch");
  form.append("file", new Blob([lines.join("\n")], { type: "application/jsonl" }), "image-batch.jsonl");
  const file = await (await api("/files", { method: "POST", key, form })).json();
  return (await api("/batches", {
    method: "POST", key,
    json: { input_file_id: file.id, endpoint, completion_window: "24h" },
  })).json();
}

/**
 * Send `requests` ([{ id, body }]) as batch jobs of at most `batchSize` each.
 * `endpoint` is the absolute path the Batch API wants ("/v1/images/..."), not the one
 * api() takes. `force` is remembered, so the download that follows overwrites.
 */
export async function submitBatches(requests, { endpoint, model, out, batchSize, force, key }) {
  const chunks = chunkLines(
    requests.map(({ id, body }) => JSON.stringify({ custom_id: id, method: "POST", url: endpoint, body })),
    batchSize,
  );
  console.log(`Submitting ${requests.length} prompt(s) across ${chunks.length} batch job(s)...`);
  mkdirSync(out, { recursive: true });
  const batchIds = [];
  for (const [i, lines] of chunks.entries()) {
    const batch = await createBatch(lines, endpoint, key);
    batchIds.push(batch.id);
    console.log(`  [${i + 1}/${chunks.length}] -> batch ${batch.id} (${lines.length} requests, ${batch.status})`);
    // After every job, so a failure part way leaves the paid ones findable.
    writeFileSync(stateFile(out), JSON.stringify({ model, count: requests.length, force, batchIds }, null, 2));
  }
}

// -- Status and download -----------------------------------------------------
function resolveBatches({ batch, out }) {
  if (batch) return { batchIds: [batch], force: false };
  if (existsSync(stateFile(out))) {
    const { batchIds = [], force = false } = JSON.parse(readFileSync(stateFile(out), "utf8"));
    if (batchIds.length) return { batchIds, force };
  }
  console.error("No --batch id given and no last-batch.json in --out.");
  process.exit(1);
}

// Polled for the life of a run; one transient 5xx must not end it.
const retrieveBatch = async (id, key) => (await api(`/batches/${id}`, { key, retries: 5 })).json();

// A batch refused at validation (an unsupported model, a bad line) says why only here.
const printBatchErrors = (b) => {
  for (const e of b.errors?.data ?? []) console.error(`  ! ${e.line ? `line ${e.line}: ` : ""}${e.message}`);
};

export async function printBatchStatus({ batch, out, key }) {
  for (const id of resolveBatches({ batch, out }).batchIds) {
    const b = await retrieveBatch(id, key);
    const c = b.request_counts || {};
    console.log(`Batch ${b.id}: ${b.status} · ${c.completed ?? 0}/${c.total ?? "?"} done, ${c.failed ?? 0} failed`);
    printBatchErrors(b);
  }
}

/**
 * Yield an output file's JSONL rows one line at a time. Batch image output embeds
 * each PNG as base64, so these files run to gigabytes; res.text() would exceed
 * V8's ~512 MB max string length.
 */
async function* streamFileLines(fileId, key) {
  const res = await api(`/files/${fileId}/content`, { key, retries: 5 });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, nl);
      buf = buf.slice(nl + 1);
      if (line.trim()) yield line;
    }
  }
  buf += decoder.decode();
  if (buf.trim()) yield buf;
}

async function downloadBatch(b, { out, ext, force, key }) {
  let ok = 0, failed = 0;
  // An expired or cancelled batch still hands over the requests it finished (and billed).
  if (!b.output_file_id && !b.error_file_id) {
    console.error(`  ! batch ${b.id} is ${b.status}, with nothing to download`);
    printBatchErrors(b);
    return { ok, failed };
  }
  for (const fileId of [b.error_file_id, b.output_file_id].filter(Boolean)) {
    for await (const line of streamFileLines(fileId, key)) {
      const row = JSON.parse(line);
      if (row.error || row.response?.status_code !== 200) {
        failed++;
        console.error(`  failed ${row.custom_id}: ${row.error?.message || row.response?.body?.error?.message || "unknown error"}`);
        continue;
      }
      const dest = join(out, `${row.custom_id}.${ext}`);
      if (!force && existsSync(dest)) { console.log(`  - skip ${row.custom_id} (exists; use --force)`); continue; }
      try {
        writeFileSync(dest, decodeImage(row.response.body));
        ok++; console.log(`  ok ${row.custom_id}.${ext}`);
      } catch (err) { failed++; console.error(`  failed ${row.custom_id}: ${err.message}`); }
    }
  }
  return { ok, failed };
}

/** Write every image the batches hold to <out>/<custom_id>.<ext>. */
export async function downloadBatches({ batch, out, ext, force, key }) {
  mkdirSync(out, { recursive: true });
  const state = resolveBatches({ batch, out });
  const batches = await Promise.all(state.batchIds.map((id) => retrieveBatch(id, key)));
  let ok = 0, failed = 0;
  for (const b of batches) {
    const r = await downloadBatch(b, { out, ext, force: force || state.force, key });
    ok += r.ok; failed += r.failed;
  }
  console.log(`\nDone: ${ok} written, ${failed} failed. Output in ${out}`);
  if (failed) process.exitCode = 1;
}
