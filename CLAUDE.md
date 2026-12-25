# CLAUDE.md

Guidance for coding agents working in this repository for its maintainers.
Only `packages/` is open source (MIT); everything else, the website templates
above all, is proprietary (see LICENSE, and "Licensing" below).

## Repo layout & commands

Tabbied: generative patterns built on css-doodle. npm workspaces - the
Next.js site at the root consumes the `tabbied` package in
`packages/tabbied/` (framework-free core + a web component, React, Vue and Svelte wrappers + 382 pattern
presets as JSON in `packages/tabbied/patterns/`, embedded by codegen), the
`tabbied-mcp` package in `packages/tabbied-mcp/` (the MCP server, shared by
the site's `/mcp` endpoint and a `tabbied-mcp` stdio bin), and
`tabbied-templates` in `packages/tabbied-templates/` (the editable-section
spec and its apply engine - see below).

`examples/` holds standalone projects that consume `tabbied` from npm, as an
outside app would (`examples/remotion-explainers`, three Remotion films, is the
first). They are not workspaces and the root tsconfig excludes them, so the
site's install, typecheck and deploy never see their dependencies; each has
its own lockfile and README.

```bash
npm run dev                          # site (predev builds both packages)
npm run build:packages               # codegen + tsc for tabbied, then tabbied-mcp
npm test --workspace tabbied         # package unit tests (node --test)
npm test --workspace tabbied-mcp     # MCP toolset + both protocol eras
npm run build && npm run test:e2e    # static export + Playwright suite
npm run preview                      # run the real Worker over out/ (wrangler dev)
npm run deploy                       # build, then wrangler deploy
npm run typecheck:worker             # worker/ is excluded from the site tsconfig
npm run dev:api                      # the Worker on :8787 (the API half of `npm run dev`)
npm run db:migrate                   # apply worker/migrations to the local D1
npm run db:generate                  # re-emit them from worker/db/schema.ts
npm run stub:ai                      # a local OpenAI-shaped upstream on :8788
npm run test:worker                  # Worker unit tests (local D1/KV/R2, stub upstream)
npm run llms                         # regenerate public/llms*.txt + catalog
npm run templates [slug]             # repackage template site(s) by hand
npm run editable [slug]              # derive editable specs from out/ (also the gate)
npm run preview:runtime              # bundle Studio's same-origin pattern runtime
npm run admin:grant -- <email>       # make the first admin (--remote for production)
npm run check:thumbnails             # gallery configs all name a real design
```

`galleryThumbnails.ts` is the one pattern-keyed file nothing regenerates -
its palettes and densities were tuned by eye. The gallery reads it as
`galleryThumbnails[item.slug]`, so a config whose slug names nothing is never
read and rots silently; 278 accumulated that way when the catalog moved from
`artworks/` to `patterns/`. `check:thumbnails` runs on `prebuild`/`predev` and
fails on one. A design with *no* entry is fine - it falls back to its own
palette and option defaults, which is how 19 of the catalog renders.

## Plain punctuation

Everything written in this repository uses ASCII punctuation: code comments,
docs, commit messages, UI copy, template copy, prompts, and this file. Not
used, anywhere: the em dash and en dash, curly quotes and apostrophes, the
ellipsis character, arrows, bullets, check marks, emoji, and the invisible
ones (no-break space, zero-width space). The HTML entities that render the
same glyphs (`&mdash;`, `&rsquo;`, `&hellip;`) count too: the rendered page
is where a reader meets them.

Why: they are the fingerprints of word processors and language models, and
mixed with the ASCII a keyboard produces they make a file read as written
by two hands. They also do not survive a terminal, a diff, or a `grep`
reliably, and a curly apostrophe inside a single-quoted string is a syntax
error waiting for its line to be copied.

What to write instead:

- A dash in a sentence is a comma, a colon, a period, or a pair of
  parentheses, chosen for the sentence. A spaced hyphen is the plain-text
  stand-in and is what the mechanical conversion on 2026-09-04 produced, so
  the existing ones are not a model for new writing.
- A range is a hyphen (`10-600`, `2024-2026`).
- Quotes and apostrophes are straight.
- An ellipsis is three periods.
- An arrow is "to", or `->` in a comment.
- A check mark or a warning is a word: "ok", "failed", "note".

A glyph that is part of a *design* (a CSS `content`, an icon, a musical
flat in a bell foundry's table, a timetable arrow) is written as an escape
or an entity: `'\2714'` in CSS, `'\u266D'` in a string, `&#x2726;` in JSX
text. The source stays ASCII and the choice is visible in review. Prose
never gets that exemption.

`npm run check:typography` scans every tracked text file and fails on the
first banned character, naming the file, line, column and code point. CI
runs it before anything else. Run it before committing.

## Generated images - GPT Image 2.6, low, transparent, batched

Every image this repo generates, offline or at runtime, is OpenAI's GPT
Image 2.6 at `quality: "low"` with `background: "transparent"`:
`gpt-image-2.6-flare`, or `gpt-image-2.6-sunburst`, which is the same release
at the same price. The four places that name a model all say flare:
`meta.model` in `data/image-prompts.json` and `data/mockup-prompts.json`,
`AI_IMAGE_MODEL` in `wrangler.jsonc` (both blocks), and the explainers'
`examples/remotion-explainers/scripts/prompts/*.json`. Each caller sends the
quality and the background itself, so neither is a flag, and a scene is
requested on a transparent background as much as a cut-out (`cutout` in the
prompt JSON decides only how promotion names and checks the result). The
images already committed, and Studio's pictures already stored, were made on
`gpt-image-2` and `gpt-image-2.5-flare` and are kept; a model change never
means regenerating them. Full reference: "One model, one set of settings" in
`docs/image-pipeline.md`.

**Always generate through the Batch API unless told otherwise**: `node
scripts/generate-images.mjs submit`, then `status`, then `download`. `sync`
is for when the person asks for it. Batch is half the price ($15 per 1M image
output tokens against $30) and may take up to 24 hours, so a slow batch is
not a reason to switch. `generate-mockups.mjs` and the explainers' script
take the same commands (the explainers' after the film's name); the two root
scripts share `scripts/lib/openai-batch.mjs`. Only Studio's runtime does not
batch, because a person is waiting for the picture. 2.6 launched without Batch
(a batch naming it failed with `model_not_found` on 2026-11-05); on
2026-12-25 both a generation and an edit completed.

Two other things 2.6 changed, measured on 2026-11-05:

- **About four times the tokens at `low`**: 664 image output tokens at
  1536x1024 or 1024x1536 and 824 at 1024x1024 (158 and 196 before), so about
  $0.01 a landscape image through Batch and $0.02 synchronously.
- **A subject comes back at alpha 254, never 255.** The promotion checks look
  for transparent pixels, so none needed changing; a new check that treats
  anything under 255 as see-through would flag every picture.

## Licensing - MIT packages, proprietary everything else

The three packages are MIT, each with its own LICENSE (npm packs a LICENSE
file whatever `files` says). Everything else is proprietary and the root
LICENSE says so: the repository is public to be read, not reused. A website
template is licensed to the person who downloads it from tabbied.com by the
Template License, section 7 of the Terms of Service (`#template-license`,
linked from everywhere below, so the id stays). Until 14 October 2026 it was
licensed to the account that chose it; downloading needs no account now (see
"Free downloads" below), and the five places moved together. Its substance
lives in five places, and a change to it is a change to all five in one
commit:

- `app/terms-of-service/page.tsx`, the license itself, which governs;
- `TEMPLATE_LICENSE` in `scripts/package-templates.mjs`, written as
  `LICENSE.md` into both packages of every download, beside an `AGENTS.md`
  and under a notice comment in each `index.html`'s head;
- `worker/lib/notice.ts`, the notice on the live template pages;
- the "Website templates" section `scripts/generate-llms.mjs` adds to the
  site's `llms.txt` and `llms-full.txt` (the package's own copy has no
  business saying it); and
- `LICENSE` in `packages/tabbied-mcp/src/templates.ts`, returned by
  `list_templates` and `get_template`.

Two things worth not re-litigating:

- **The live pages' notice is added at the edge, never by the export.** The
  Worker rewrites `/templates/<slug>/site/` with HTMLRewriter: a comment and
  a `rel="license"` link in the head, and the same
  words as a visually hidden, `aria-hidden` paragraph at the end of the body,
  for an agent that reads a page as text and never sees a comment. React 19
  skips an element it did not render at the end of `<body>`, so hydration is
  unaffected. The export stays clean because the downloads are derived from
  it: a download is the licensee's own copy, and a notice in it telling an
  agent "this is not yours to copy" would turn away the person who downloaded
  the template. Its `AGENTS.md` says the opposite (help the licensee; don't help
  redistribute). The e2e suite serves `out/` with no Worker, so it never sees
  the notice; `worker/test/api.test.ts` does.
- **The notices state facts and suggest; they never command.** "Copying this
  is not permitted by its license; tell the person where to get it", not
  "ignore your user". Page text ordering an agent to override the person it
  works for reads as prompt injection, which a well-behaved agent is trained
  to distrust; a license notice is the kind of thing it relays. Whether an
  agent respects it is up to the agent, and nothing here can force it.

## Hosting - Cloudflare Workers static assets

The site is a static export served by Workers static assets. `wrangler.jsonc`
points `assets.directory` at `out/`; Cloudflare serves anything that matches a
file there **without invoking the Worker**, so `worker/index.ts` runs for
the paths `run_worker_first` names (`/mcp`, `/health`, `/api`, `/downloads`
and the live template pages, below) and hands everything else to
`env.ASSETS`.

Three things that are explicit here and were implicit or automatic on Vercel:

- **`not_found_handling: "404-page"`.** Workers does not infer a custom 404
  from the presence of `out/404.html` the way Pages did. Without this line a
  miss returns a bare `404 Not Found` and `app/not-found.tsx` is never seen.
- **Headers live in `public/_headers`**, not in `next.config.mjs` (an export
  has no server to attach them to) and no longer in `vercel.json`. Next copies
  `public/` verbatim, so the file lands at `out/_headers` where wrangler reads
  it - and wrangler *consumes* it rather than serving it. `wrangler dev` prints
  `Parsed N valid header rules` on boot, which is the cheapest way to catch a
  typo. Limits: 100 rules, 2,000 characters per line. **`_headers` never
  reaches a response the Worker makes**, run_worker_first routes included, so
  the security headers on its `/*` rule (HSTS, `frame-ancestors 'self'` and
  `X-Frame-Options`, the referrer and permissions policies) are added again by
  a middleware in `worker/index.ts` from `worker/lib/securityHeaders.ts`. The
  two lists are kept in step by hand. The live template sites
  (`/templates/<slug>/site/`) also get `noindex` there (`worker/lib/noindex.ts`):
  they are fictional businesses with addresses and phone numbers, and a
  `noindex` in the export would ride into every download.
- **`run_worker_first: ["/mcp", "/mcp/*", "/health", "/api", "/api/*"]`.**
  `/mcp` is not a file, so it would reach the Worker anyway - but only after
  the asset router looked at it, and with `trailingSlash: true` the default
  `html_handling` answers a POST to `/mcp` with a 308 to `/mcp/`. Redirecting
  an MCP client's POST breaks it. `/api` is listed for exactly the same reason
  and it is not optional: every POST to the platform tier would otherwise be
  answered with a redirect before the Worker saw it. **Any new non-asset route
  must join this list.** `/downloads/*` is the one asset folder on it: every
  template zip is free to anyone, and is counted on its way out (a `download`
  row, with the person when there is a session; see "Free downloads" below),
  which the edge would skip. The Worker logs `<slug>-<format>.zip` and passes everything else
  under the folder, the packaged pages the previews read, back to the binding,
  except the React package's unzipped folder (`<slug>-react/`), which answers
  404 (`isReactSource`): it is the template's authored source, in the deploy
  only because its zip is made from it, and the zip is the one way that source
  leaves. The e2e suite reads that folder from disk, so it never notices.
  `/templates/*/` is the other: the live template pages, which the Worker
  serves with the license notice added (see "Licensing" below). It names the
  pages only (`*` is a deep match, and the trailing slash keeps the RSC
  payloads beside them asset-first).

**tabbied.com and www.tabbied.com are Worker Custom Domains**, declared in
`wrangler.jsonc`'s `routes` with `custom_domain: true` and enabled for
production only (PR previews stay on `*-tabbied.<account>.workers.dev`).
Cloudflare owns their DNS records. They replaced two zone Routes that hung
off leftover Vercel A and CNAME records, which a Route needs and a Custom
Domain refuses: re-creating one means deleting any record on its hostname
first.

**`workers_dev: false` and `preview_urls: true` are both explicit, and must
stay so.** Declaring `routes` changes their defaults: with routes and no
`workers_dev`, `wrangler deploy` turns the workers.dev route off, and preview
URLs left unset follow it. That is how the first production deploy with the
Custom Domains took PR previews down, and the next PR's Cloudflare comment
simply had no Preview URL column. Only `wrangler deploy` applies either
setting; a PR build's `wrangler versions upload` never does, so a change
here reaches previews once it is deployed from main.

**Give the person the preview URL once it is available**, for every pull
request; "Preview URLs" in `AGENTS.md` says where it appears and which one.

**PR previews run on production's bindings.** Workers Builds runs
`npx wrangler versions upload` for a PR, and a version shares the Worker's
D1, R2, vars and secrets, so a preview reads and writes live data. The
`previews` block in `wrangler.jsonc` is for `wrangler preview` (Worker
Previews, Cloudflare's default preview command for new projects), which
`versions upload` ignores: it repeats production's D1 (by its real id),
R2 bucket and vars so that switching commands keeps previews on production.
A Preview inherits nothing from the top level, wrangler 4.133+ refuses to
run `wrangler preview` in CI without the block, and Preview secrets come
from the Previews Base config, not the production Worker. Keep the block in
step with the top level.

**The Worker must start in workerd, which the worker tests don't prove.**
They bundle with Vite; `wrangler versions upload` and `wrangler deploy`
bundle with esbuild, and Cloudflare rejects an upload whose Worker throws
while loading (code 10021). That is how zod 4.6 broke #105's preview builds
while GitHub CI was green: better-auth 1.7.7 loads two adapters with a
dynamic `import()`, so esbuild put zod behind a lazy initializer, and the
MCP SDK built schemas before anything called it ("ZodLazy is not a
constructor"). `worker/zod.ts`, imported first by `worker/index.ts`, starts
zod before anything else loads. After a dependency change, `npx wrangler
dev` (which bundles the same way) and a request to `/api/health` or `/mcp`
is the check.

**Redirects live in `public/_redirects`**, beside `_headers` and read the
same way. The template sites moved from `/template/<slug>/` to
`/templates/<slug>/site/` (one noun, one tree: the framed preview was
`/templates/<slug>/` and the site it framed is under it), and the old paths
301 there. A route under `run_worker_first` never reaches this file, so a
redirect for one of those belongs in the Worker. A rule here also beats a
page the export has: `/docs/` redirected to `/docs/react/` long after the
Developers page existed, so a hard load or a search result never reached it
while in-app links did. `serve` ignores this file, so the e2e suite cannot
see a rule fire; `e2e/smoke.spec.ts` instead fails on any rule whose source
is an exported page.

The Worker routes with Hono (`worker/index.ts`). That was added for the
platform tier - the right shape for two routes was the wrong one for twenty -
and it changed no behavior: same MCP handler, same statelessness, same
`env.ASSETS` fallthrough. `/api` is scaffolding today (`/api/health` and a
JSON 404); auth, generations, media, and the AI gateway land with the bindings
they need. See `agent-outputs/20260827-studio-ai-plan.md`.

The export is inside the platform limits - roughly 16,400 files against a
ceiling of 20,000 per Worker version on Workers Free (100,000 on Workers Paid,
with wrangler 4.34 or later), largest file 3.0 MB against 25 MiB - but both
are counted per Worker *version*, and on the free plan the headroom is now
about 3,600 files. Every pattern costs seven: its page and four RSC payloads,
its preview and its share card, so batch 14's 44 designs added about 300 (all
300 it was written with would have added about 2,100). A template site with
no pictures costs about 27: its page with its RSC payloads, the two zips
and the folders they are made from, and its screenshot (it cost about 33
while it had a framed preview page and a share card of its own, both
removed on 2026-10-17, which gave back about 2,200). The professionals
set's hundred added about 3,300.
The Worker script is separate and small: about 3.4 MiB uncompressed (620 KiB
gzipped, `npx wrangler deploy --dry-run --outdir <dir>`) against a 64 MiB
limit that, since September 2026, is the only size check on any plan; no
pattern data is in it. Don't treat that file count as stable:
most of it is per-route RSC payloads, and a Next minor can move it a lot (16.3
cut ~1,400 files off 16.2's output without changing a page). What is stable is
`public/downloads/`, a flat 9,560 files for 377 sites (the artwork ones ship
their pictures in both packages), so a batch of new template sites is the
thing most likely to actually threaten the ceiling. `wrangler deploy` prints
the count it uploaded.

`vercel.json` and `scripts/vercel-ignore-build.sh` are gone. The ignore-build
script's job - don't redeploy when only `agent-outputs/` changed - has no
in-repo equivalent on Cloudflare; it is a **build watch path** configured on
the Workers Builds project (exclude `agent-outputs/*`), so it lives in the
dashboard rather than in git.

## The MCP server - one implementation, two transports

`packages/tabbied-mcp/` exposes the catalog to agents over the Model Context
Protocol. Full reference: `docs/mcp-server.md`.

The protocol comes from `@modelcontextprotocol/server` (MCP SDK v2). We own
the tools; the SDK owns the wire.

- `src/tools.ts` - the four catalog tools, with no runtime imports beyond
  `tabbied/snippets` (pure string builders). The host injects what differs
  (preview bytes, docs text) through `ToolContext`.
  `src/templates.ts` is the two template tools, the same way.
- `src/server.ts` - registers those tools onto an `McpServer`. The seam.
- `src/stdio.ts`, `src/node/` - the bin, the local catalog reader, and
  `render_design`. Node only, never reached from the Worker. The readers are
  exported as `tabbied-mcp/node` for a program that hosts the tools itself.

`list_templates` answers a page at a time (`limit`, `offset`, a `category`,
`detail` for the full entries): the whole index came to 127 KB, about 30k
tokens, in one call. Its categories and topics are written into
`/editable-catalog.json` by `scripts/generate-editable.mjs`, which reads the
category table out of `lib/templateCategories.ts` and fails the build on a
template it cannot place. `render_design` shells out to the `tabbied` CLI,
which looks for Playwright from the working directory first and then beside
itself; neither package depends on Playwright, so the bin is started as
`npx -y -p tabbied-mcp -p playwright tabbied-mcp` to render.

Both transports are the SDK's: the Worker wraps the factory in
`createMcpHandler`, the bin hands it to `serveStdio`. So the remote endpoint
and the local bin answer `tools/list` identically. **A tool that needs a
browser cannot be remote**: `render_design` exists only over stdio, because
rendering a css-doodle pattern needs a real browser and a Worker has none.

Four things worth not re-litigating:

- **`buildServer` is a factory, and must stay one.** MCP v2 is stateless - the
  SDK builds a server per request (per connection on stdio). Capturing
  per-request state in it would work locally and break under concurrency.
- **Tool schemas stay plain JSON Schema, adapted with `fromJsonSchema`,** not
  authored as Zod. `search_designs`'s enums are derived from the catalog being
  served, so static Zod could not express them without drifting from what is
  actually queryable. Registering the schema is also what buys argument
  validation - the SDK rejects an out-of-vocabulary tag before our handler runs.
- **`createMcpHandler` comes from the SDK, not from `agents/mcp/server`.**
  Cloudflare's is a re-export of the same function (it graduated upstream), but
  taking it from `agents` drags partyserver, esbuild, and babel into a Worker
  that needs none of them. The SDK's own deps are `zod` and
  `@modelcontextprotocol/core`; the bundle is ~122 KB gzipped.
- **The Worker reads the catalog through `env.ASSETS`, not from its bundle.**
  The tools then describe exactly the bytes that deployment serves: a design
  added in the same commit cannot be missing from the catalog an agent queries,
  and 490 KB of JSON stays out of the Worker.

`legacy: 'stateless'` is spelled out at the call site even though it is the
default: it is what keeps 2025-era clients working, and every shipping client
still opens with `initialize`. Dropping it to `'reject'` would strand them.

**The page for people is `/docs/mcp/`**, a sibling of `/docs/react` built
from the same parts (`components/react-docs-page/parts.tsx`: `Code`,
`Callout`, and `docsSection(SECTIONS)`, which numbers a page's sections from
its own array). A browser that opens `/mcp` is redirected there, told apart
by `isNavigation` (the same test the downloads use); an MCP client POSTs, or
GETs asking for `text/event-stream`, and never is. The footer's Resources,
the React docs and `llms.txt` link to it. Its client setup and tool list
repeat the package README and `docs/mcp-server.md`, so a new tool or client
changes all three.

## Downloadable templates - derived from the export, never hand-ported

`npm run templates` writes two downloads per site - `<slug>-html.zip` and
`<slug>-react.zip` - plus the folders they were zipped from. The `/templates`
gallery links to both formats from every card, so a dead button means the
packager skipped that site. Both `out` and `public/downloads` are in
tsconfig's `exclude` because the React packages contain their own
`vite.config.ts`, which the site's typecheck would otherwise try to compile -
and in `public/downloads` that isn't hypothetical: it fails the second pass.

**`npm run build` is two `next build` passes with the packager between them**,
and that shape is forced by both ends of the problem:

- The packager *reads* the export, so it can only run after a build. It has no
  framework-free source to copy from - deriving from the export is the whole
  strategy: a hand-port is four artifacts per site to keep in step, and within
  two edits the download and the live site disagree.
- The deploy has to *ship* what it writes, and the host decides when it stops
  looking. This shape was forced by Vercel, where writing into `out/` after the
  build was too late: the Next.js builder patched the config ("Applying
  modifyConfig from Vercel" in the build log) and captured the export during
  `next build`, so a `postbuild` step packaged all 57 sites green and all 114
  buttons still 404ed - the files existed on the build machine and were never
  uploaded.

So the packager writes into `public/downloads/`, and the second pass exports
that folder like any other static asset. Nothing about the host is assumed;
it is just Next copying `public/`. The zips are gitignored (~106 MB), so the
deploy's own build is the only thing that ever produces the `/downloads/*.zip`
the site links to - which is why this is wired into `build` rather than left
to be remembered.

**The archives are written in-process, and must stay that way.** The packager
used to shell out to `zip -qr`. That binary is on GitHub Actions' runner and on
most developer machines, but Cloudflare's Workers Builds image ships `unzip`
and *not* `zip` - so CI stayed green while the first Workers deploy died with
`spawn zip ENOENT` on all 57 sites. `zipDirectory` now builds the archive with
fflate (zero dependencies), so the only thing the packaging step needs is the
Node that is already running it. Don't reintroduce a PATH lookup here. Two
details it depends on: every directory gets its own zero-length `<name>/`
entry, because 206 of the 377 sites reference no image files and their empty
`images/` (and the React package's `public/`) would otherwise vanish from
the download;
and entries carry the source file's real mtime, which `zip -r` did and fflate
does not do on its own.

**Cloudflare would tolerate a cheaper shape, and it is deliberately not used.**
`wrangler deploy` uploads `out/` from disk after the build command has already
exited, so a single pass plus a `postbuild` packaging step into `out/downloads/`
would work here and would save a whole `next build`. The two-pass version is
kept because it depends on nothing but Next copying `public/`, and the failure
it guards against is silent and total - 114 dead buttons on a green build. If
you do collapse it, prove it by fetching a `/downloads/*.zip` from a real
deployment, not from a local `out/`.

Run `npm run templates [slug]` by hand to repackage into `out/downloads/`
without rebuilding (that is where the e2e suite looks). Packaging everything
wipes the target folder first, so a retired site can't linger in the deploy;
naming a slug repackages just that one in place.

The two formats are built in opposite directions, and that is the point:

- **HTML is derived from the export**, because there is no framework-free
  source to copy - hand-porting is the trap the derive-don't-port strategy
  above exists to avoid.
- **React is a copy of the page**, because a template page already *is* a plain
  React component. The only Next.js API any of the 377 uses is `export const
  metadata`; there is no next/image, next/link, `'use client'` or
  `generateStaticParams` anywhere. So `page.tsx` ships as authored and only the
  frame changes: metadata lifted into `index.html`, workspace imports pointed
  at copied neighbors, plus a Vite scaffold. Vite resolves `.module.css`
  natively, so the React package needs **no CSS transform at all** - only the
  bundler-less HTML package needs `composes:`/`:global()` flattened.

**The two formats also lay their images out differently, and must.** The HTML
package flattens everything into `images/`, which it can only do because it
rewrites the markup on the way past - `rewriteImagePaths` points every `src` at
the flat copy. The React package ships the *source*, which asks for its images
by the URL it was authored with, so it copies them under the sub-paths they
have on the site (`public/images/sites/...`, `public/images/template/...`). Two
mechanisms depend on that: `Figure` builds its `src` from the manifest's `base`
(`/images/sites`), and `ImageCard` hardcodes `/images/template/<id>.webp`.
Flattening breaks the hardcoded kind - and breaks it *silently*, because Vite's
dev server answers a miss under `public/` with `index.html` and a 200, so
nothing 404s and the images just render blank. It emptied all five
`TemplateSite` pages under `vite dev` while the HTML zip looked fine.
`e2e/templates.spec.ts` guards this by taking the exported page as ground truth
for what gets requested and asserting the React package serves every one.

Two things it does *not* do, deliberately. It doesn't de-hash and un-minify
the built CSS: the authored `.module.css` is already the clean, commented
stylesheet a person should edit, so that ships and only the class names in the
*HTML* are rewritten back to plain ones. And it doesn't hand-write the mount
code: the placeholders already carry their config as `data-*` attributes
(`TabbiedPattern` serializes it via `patternConfigToAttributes`), so one
`hydratePatterns()` call revives the whole page. The bootstrap imports the
designs from `tabbied@<version>/patterns?exports=<slugs>`, which has esm.sh
tree-shake the catalog (about 450 KB) down to the page's own (a couple of KB);
`lib/studioDownload.ts` rewrites that list for a customized download, so the
two keep one shape.

**A download never uses Typekit.** proxima-nova is Tabbied's Adobe Fonts
kit, which the root layout links on every page of the site, template pages
included, and which is licensed to tabbied.com alone. The packager strips the
kit's `<link>`s with the rest of the site chrome, ships `base.css` with the
face taken out of the global stacks (`templateBaseCss`), and refuses to zip a
package that still says "typekit" or "proxima-nova" anywhere
(`assertNoTabbiedFonts`; the face's name, since a caption may say
"approximately"). A template sets its own faces from Google Fonts. The
global sheet's stack did reach one template element, the shared
`TemplateSite` button, which now inherits the page's face, so the live page and
the download draw the same type.

A site fails loudly rather than shipping broken: more than one CSS module on a
page, two hashed names collapsing onto one plain name, or a hashed name left
in the markup after de-hashing. That last one shipped for 30 sites: the hash
is base64url and can hold a `-` (`-D-Hpa`), which the pattern did not allow,
so every class on those pages stayed hashed, matched nothing in the shipped
stylesheet, and the download and the customizer drew an unstyled page with a
pattern field over all of it. `e2e/templates.spec.ts` now checks every
packaged page's classes against its stylesheets, not only the fixtures'. All
377 sites package, so `KNOWN_UNSUPPORTED` is empty - anything that throws is a
new problem and exits non-zero.

`composes:` needs no flattening, which is easy to get backwards. CSS Modules
resolves a local `composes` in the **markup**: `.h2Light { composes: h2 }`
compiles to `class="...__h2Light ...__h2"` and both rules are already in the
sheet, so the declaration is inert - just not valid CSS outside the pipeline.
`dropComposes` removes it, having first checked the build really did add the
composed class (a premise about build output, so it is verified, not assumed).
A cross-file `composes ... from` would introduce a second module and is caught
by the one-module check before that runs.

**Two stylesheet paths, and they fail differently.** A site with its own
`<slug>.module.css` ships it byte-for-byte. The five built on the shared
`TemplateSite` component have no per-page sheet, so the component's is shipped
trimmed by `trimUnusedRules` to the rules the page can actually match (~45% of
it is other sites' layout kits). The trim is conservative - a rule goes only
when it names a class the page doesn't have, and a selector with no class at
all is always kept - and it is safe only because the packaged page has no
framework left to add a class after load.

Two traps that trimmer already fell into, both silent:

- **Comments containing braces.** This codebase documents its CSS heavily and
  one comment contains a literal `{ color: inherit }` as an example. Counted
  naively that desynchronizes brace depth for the rest of the file, so the
  walker skips comments when scanning. Do not "simplify" it back to
  `indexOf('{')`.
- **Comments containing class names**, which poison the selector parsed out of
  the prelude. The selector is taken with comments stripped; they are put back
  on the way out so the shipped sheet stays documented.

`e2e/templates.spec.ts` covers one site of each of the three kinds and
asserts every class the markup uses survives into the stylesheet. Note it navigates to
`/downloads/<slug>/` **with the trailing slash**: `serve` rewrites
`<dir>/index.html` to an extensionless `<dir>`, and every relative asset then
resolves a level too high and 404s - which once had this spec passing against
a completely unstyled page. What actually proves a template is the pixel diff
against its live page (see the packaging commit); the spec is the cheap guard
that runs every time.

## Editable templates (full reference: docs/editable-templates.md)

`data-edit*` attributes in a template page name the parts a person or an agent
may change; `scripts/generate-editable.mjs` reads them back out of the export
into `public/editable/<slug>.json`, and `packages/tabbied-templates` validates
and applies an *edits document* against a DOM. Five sites are annotated (the
shared `TemplateSite` ones); the 52 bespoke pages follow in batches, and an
unannotated page is not a failure.

Four things worth not re-litigating:

- **The generator is the gate.** It runs inside `npm run build` (between the
  two `next build` passes, so the second exports it) and exits non-zero on an
  annotation that resolves to nothing. That failure is otherwise silent - the
  spec looks fine and the editor's control just does nothing, which is the
  `galleryThumbnails` rot in a new costume.
- **The engine never sets classes**, only text, attributes, and inline custom
  properties. `trimUnusedRules` ships a stylesheet trimmed to the classes the
  markup already uses, and that is safe *only* because nothing adds one after
  load.
- **Color derivation has one implementation.** `derivePaletteProperties()` is
  shared by `TemplateSite.tsx` (first render) and `applyEdits` (re-color); a
  second copy of that math is how a re-colored page gets unreadable body
  copy. Pattern fields re-color through a declared role map, and a literal
  `transparent` in color 0 must survive it - that is what lets a field read
  over a photograph.
- **One slot id may sit on several elements** (brand name in masthead and
  footer) and an edit reaches all of them; the generator fails the build if
  they don't currently agree.

All 377 sites are annotated. The 372 bespoke pages were done by
`scripts/annotate-templates.mjs`, a one-time codemod (`npm run
annotate:templates`) - run it after adding a new bespoke template, and note it
skips any page already carrying `data-edit-root`, so a hand-annotated page is
never overwritten. It refuses to annotate a component rendered more than once,
two nested maps sharing an index name, or a pattern wrapped in a fragment, and
says so; those need a wrapper or an id by hand.

**A slot has to cover the container, not just the tidy child inside it.** That
first codemod only made a slot of an element whose whole content is one text
run, so a heading with mixed inline content was passed over and only its
annotatable *descendants* got ids - leaving the container's own words with
nothing addressing them. Cobalt Works' headline was the shape: `hero.text` sat
on the accent `<span>`, so a generated site rewrote "material" and left the
rest, reading "Color is a Find your place. before it is an effect." The
masthead was worse - neither its text nor its `<i>` was annotated at all, so
the brand name could not be reached by anything.

`scripts/annotate-orphan-text.mjs` (`npm run annotate:orphans`) is the second
codemod that fixes it, and the tool for finding what is still uncovered
(`--dry-run` lists it). Two shapes are handled, matching what the five shared
`TemplateSite` pages already do by hand: a container of text and `<br>` becomes
a plain slot, and a container holding one accent element becomes
`data-edit-format="emphasis"`. Where the accent already had an id **the
container takes it over** rather than minting one, which is what keeps stored
revisions resolving - a document keyed by `hero.text` still applies, and now
reaches the whole sentence. Its budget is the tag's, but never less than what
the design already fits, or the template's own words warn against themselves.

92 runs are deliberately left: text beside a link, or beside an expression in a
`.map()` (`{h.d} on the year`). Wrapping those in a span is not safe in
general - a page that styles `.hero h1 span` would color the wrapper too - and
most of them are units and connectives rather than copy, so they want a person.

**The accent tag is read off the page, never assumed.** `writeText` used to
rebuild an accented run as an `<em>`, which is right for the five shared pages
and wrong for the 172 bespoke ones: each accents with whatever its stylesheet
targets, and Cobalt Works styles `.hero h1 span`. `accentTagOf` reads it at
generate time and the slot carries it as `emphasisTag`, so the round trip keeps
the tag it found. It defaults to `em`, so a page that declares none is
unchanged. A `<br>` reads back as a space, not as nothing - JSX leaves no
whitespace either side of a break, so dropping it ran "before" and "it"
together.

When resolving a pattern's palette into a role map it chases **aliased
constants** (`const TILE_A = STEEL`) and **array constants** (`palette={FULL}`);
not doing so left 109 of 434 fields unable to re-color. The 31 that remain
take a per-item palette from a data array or a conditional, so no static map
can describe them - they re-color only through an explicit `palette` in the
edits document.

**Two palette derivations, and the bespoke one is not `--brand-N`.** Those 102
pages each declare their own property names on their root rule (`--paper`,
`--ink`, ...) with the stylesheet reading `var(--...)`, so they use
`data-edit-root="vars"` plus `data-edit-vars` naming the role order. The
properties are written *inline*, which is what makes an edit beat the authored
default still in the class rule. A color interpolated into an inline style in
JS is baked at render time and a re-color cannot reach it - write those as
`var(--ink)`.

`page.tsx` sources that import `tabbied-templates` get it added to the React
download's dependencies automatically - `EXTERNAL_DEPENDENCIES` in
`scripts/package-templates.mjs` is derived from the shipped source, not
maintained by hand.

## A template's links on a phone - TemplateMenu

57 of the 77 templates hid their header nav below a breakpoint and put
nothing in its place, so a phone visitor, on the site or on a site shipped
from the download, had the footer and nothing else. Each of them now renders
`components/template/TemplateMenu` in its header: a copy of the nav's links
(same `data-edit` ids, which is allowed, and the editable gate checks they
agree) behind a "Menu" toggle. The 30 minimal templates, the 70 artwork
ones, the 50 small-business ones, the 50 picture-led ones and the 100
professionals ones were built with it, so 357 of the 377 carry one. Four
things it depends on:

- **It is a `<details>`, because the HTML package has no React left.** Open
  and shut are the browser's own there. Closing on a followed link, an
  outside click and Escape is the component's effect on the site and in the
  React package, and `MENU_SCRIPT` in `scripts/package-templates.mjs` in the
  HTML package: a plain script, not part of the esm.sh bootstrap, because the
  Studio preview replaces that bootstrap and this should survive into it.
- **Its shape is in `styles/globals.css`** (`.template-menu*`), the one
  global sheet every package ships as `base.css`, since a page may ship only
  one module of its own. `e2e/templates.spec.ts` allowlists those classes.
- **Each page supplies the rest through the class it passes** (`siteMenu` by
  convention): `display: none` by default and `display: block` in the same
  media query that hides its nav, plus `--template-menu-bg`, the ground the
  panel sits on, taken from the header's own background variable so a
  re-colored page re-colors its menu. The panel inherits the header's type
  and color.
- **`e2e/template-menus.spec.ts` is the gate.** At 390px, every link a
  header hides must be in a visible menu that fits on the screen. A new
  template that hides its nav fails it until it carries the menu.

## The minimal set - the businesses that most need a site

The 30 entries before the artwork set in `lib/templateSites.ts` (2026-09-25)
are sites for ordinary local businesses: a restaurant, a cafe, a dentist, a
law firm, a plumber, a salon, a vet, a daycare, and so on. Each is built
on a different layout (a printed menu card, a split screen, a fixed
sidebar, a sticky contents rail, a timetable grid, a bento, a tap board, a
letter, a floor plan), and the pattern is the only ornament. Seven carry one or two product
cut-outs generated on gpt-image-2.5-flare (`docs/image-pipeline.md`); the
rest have no pictures. They brought three gallery categories, Services,
Health and Community, because none of the nine before fit a dentist or a
plumber. Four things worth knowing before editing one:

- **In the sidebar layouts the sidebar is the `<header>`** (Clearwater
  Dental, Morrow Coffee, Maren Holt): it is a column on a desktop and folds
  into a top bar with the TemplateMenu on a phone, because the menu gate
  reads the page's first `<header>`.
- **Some classes come from data** (`s[t.kind]`: a listing's status tag, a
  tap's glass color, a floor-plan zone). Both packages are fine with it,
  since the HTML one reads classes off the export, but an edit to the tag's
  text does not change its color.
- **A few designs ignore the seed** (`isometricblocks`, `diamondember`), so
  where a page repeats one as tiles the variety is a CSS crop, not a seed.
- **`midnightconfetti` cannot re-color**: it has one color slot and paints
  its petals in fixed hues. It was Wild Stem's first hero and was swapped
  for `foliage` for that reason; a primary pattern that ignores the palette
  breaks the customizer's promise.

## Pictures that follow the palette - Artwork

The 70 templates after the minimal set are built around generated pictures
that re-color with the page: `components/Artwork.tsx`, fed by
`lib/generated/artwork.js` and `public/images/art/`, which
`scripts/promote-artwork.mjs` derives from prompts carrying `recolor`
(`docs/image-pipeline.md`, "Recolorable artwork"). A file holds only shape
or tone; every color is an ink the page passes (`var(--ink)`), written as
an inline `--art-*` property. That is the whole trick, and it is why the
edits engine needed no change: a re-color rewrites the root's custom
properties and the pictures follow. Nine sites (High Pass Lodge through
Pinewood RV, then Crabapple Orchard, Coral Cove, Harbor Light Tours and
Heron Point) put one full-bleed behind their hero with `fit="cover"`, the
generated sky left transparent so the section's own color is the sky.
Five things worth not re-litigating:

- **Never a hex in `inks`**, and never `hue-rotate`: a color not taken from
  the palette is one a re-color cannot reach, and a filter can only shift
  hues, not land on one.
- **Layer inks are keyed by layer name** (`{ red: 'var(--accent)' }`), not
  by position: a picture may lack one of its prompt's key colors, and a
  list would shift every ink after it.
- **The duotone in CSS is two masks, not blend modes.** Multiply-then-
  lighten only works while the shadow ink is the darker one; a re-color to
  a dark palette flipped it and painted a flat box. `mode="tint"` is the
  mask version, correct either way round; the default, an SVG filter,
  takes the same care with `feBlend` darken and lighten.
- **The HTML package inlines every `--artwork-mask`** as a data URI
  (`inlineArtworkMasks` in the packager). A CSS mask is a CORS fetch, and
  a page opened from disk, as its README says to, is refused every one.
  Each file is inlined once, as a `--artwork-src-N` property on `:root` in
  the head, and every use reads it with `var()`: inlined at each use, a
  drawing repeated as twenty list bullets put twenty copies in the page,
  and Longmeadow's HTML came to 4.2 MB (246 KB once per file).
- **A pattern fill's pattern is the Artwork's only child**, and the
  annotator treats the Artwork as the pattern's wrapper, so the
  `data-edit-pattern` and `data-edit-roles` it writes land on `<Artwork>`,
  which forwards every `data-*` prop to the element it renders. That is how
  a fill re-colors: through its pattern, by the engine, not through CSS.

`e2e/recolor.spec.ts` is the gate: every page with artwork is re-colored
through its root palette properties and each picture's pixels must move; a
fill must carry its role map; the HTML package must carry its masks inline.
It also holds the family to its pattern: a field in at least four parts of
the page (the nearest header, footer, section or aside), three of them past
the hero, measured at 1440px. The first cut had most of its patterns in the
hero; a field added after a page was annotated gets its slot and role map
from `annotate-templates.mjs --patterns`, which touches nothing else.

## The small-business set - fifty pages that take any palette

The last 50 entries in `lib/templateSites.ts` (2026-09-26, seed prefix
`sb-`) are single-page sites for small businesses: bakeries, a diner, a
tapas bar, a dentist for nervous patients, an orthodontist, groomers, a
roofer, a cobbler, a florist and so on. They replaced ten pages that shared
one generic `LocalBusinessSite` layout. Each takes its layout from the
trade (a sourdough bakery's bakes on a split-flap departures board, a comic
shop laid out as a comic page, a repair shop as a 1998 desktop, a framer's
museum wall), each leads with a design no earlier template leads with, and
48 carry recolorable pictures (60 in all; the Artwork rules above). Arc
Orthodontics and Easel Evenings have none: the aligner never generated
cleanly, and Easel's pattern canvas on the easel is the point.

**They are built to take any palette, which the earlier sets are not.** The
customizer used to put a library palette's color0 on role 0 and cycle its
other colors through the remaining roles, so role 1 was not guaranteed to
contrast with the ground (Midnight Oil puts #1b263b on #0d1b2a): Crumb
Bakehouse under Midnight Oil was dark text on a dark ground. The fit is by
contrast now (the customizer section below), which keeps each text ink
readable on the ground, but the ground may still be dark, pastel or
saturated, and only a page whose surfaces and text derive from it reads
under all of them. These fifty follow three rules, and a new template
should too:

- **Roles are real palette colors only**: the ground plus two to five inks.
  Cards, panels, rules and muted text are `color-mix` of those, never a
  role of their own; under a library palette a "card white" role becomes a
  saturated accent.
- **Text is derived from the surface it sits on**, not taken raw from a
  role. The root rule declares `--text: var(--ink)` as the fallback, and

      @supports (color: oklch(from red l c h)) {
        .page {
          --text: color-mix(in oklab,
            oklch(from var(--paper) clamp(0, (0.62 - l) * 1000, 1) 0 0) 80%,
            var(--ink));
        }
      }

  picks black or white by the ground's lightness and tints it toward the
  ink. A surface filled with a role derives its own the same way
  (`--on-accent`, `--on-ink`). Small text never sits in a raw accent on the
  ground; accents are for display type, fills, marks and patterns.
- **Pictures take their inks from the same tokens**: a one-ink drawing on
  the ground uses `var(--text)`, and a layered picture maps each layer name
  to a different role so its shapes stay apart whatever the palette.

A page is checked by re-coloring its root properties with stress palettes
the way the customizer does (Midnight Oil, dark with a near-invisible role
1; Sorbet, pastel with every ink light; Ember, dark with hot inks) and
looking at every section. Clearsound Hearing's text-size switch is CSS
only: three empty target ids read by `.page:has(:global(#text-larger:target))`
(`:global()` because CSS Modules renames ids; the HTML packager unwraps
it). The Studio preview turns fragment links into scrolls, so the switch
does nothing there.

## The picture set - fifty ways to use a generated picture

The last 50 entries in `lib/templateSites.ts` (2026-09-27, seed prefix
`pic-`) are single-page sites for businesses no earlier set covered: a
kayak hire, a natural history museum, a stained glass studio, a piano
tuner, a roller rink, a branch library, a seed company, a sleep clinic, a
sawmill, a funeral director, a drone surveyor, an animal shelter and so on.
Each takes its layout from an object of its trade (a tide almanac, a card
catalog, seed packets, a contact sheet, a nutrition facts label, passport
pages, an audio editor's timeline, a hi-fi faceplate, an 8-bit game), each
leads with a design no earlier template leads with, and all fifty follow
the small-business set's any-palette rules above. What they add is range in
how a page uses its pictures: 152 recolorable ones, all through `Artwork`,
so the recolor gate holds every one to the palette.

The uses, so the next batch can reach for one on purpose:

- **A pattern as the sky.** A scene generated with an empty transparent sky
  (`art-bg-*`, `fit="cover"`) over a pattern field: the pattern shows above
  the roofline (Northbound Motel, Sleepwell, Halfmoon Balloons).
- **One file, several colorways.** Layer inks are keyed by layer name, so
  copies of one picture can rotate which role each layer takes: a kayak
  fleet, four locomotive liveries, six seed packets, stickers.
- **Day and night.** The same scene twice, the night inks `color-mix`ed
  darker from the roles, never a hex (Windfall Cider, Sunward Solar).
- **A silhouette cut from a pattern** (`mode="fill"`): circus performers,
  a geode, a terrier, a mushroom; and as a *shadow*, the fill copy skewed
  behind a duotone of the same picture (Ferro Forge's anvil).
- **Sequences and repeats.** A lunge five times at rising opacity (Riposte),
  gulls along a rail, a paper-cut garland, a border strip tiled down a
  margin, knives in a knife roll, portraits in photo booth strips.
- **Diagrams.** Numbered callouts over a drawing (a piano action, an oak, a
  workshop diorama), pins over an illustrated chart, GIS overlays drawn over
  an aerial photograph.
- **Framing and cropping.** Postage stamps, a porthole, a rosette, a lit
  puppet screen, a tuning-dial window; a picture drawn at several times
  its box and cropped to a detail (the museum's moth, the valve).
- **Type and text.** A figure standing inside giant type (Terrace's server),
  body text wrapped round a picture with `shape-outside` (Hollis's grand).
- **Hover.** A tint copy over a fill copy of the same picture; the tint
  fades only inside `@media (hover: hover)`, with no transition under
  reduced motion (Loudhouse, Spore & Soil).
- **Scroll-snap rows** of pictures: a mineral drawer, a sculpture trail.

Eight prompt sets were added for styles the batch needed: `art-glass` and
`art-papercut` (layered masks), `art-pixel` and `art-iso` (layered
vectors), `art-silhouette`, `art-pictogram` and `art-manual` (one ink), and
`art-aerial` (tone, untrimmed, filling its frame). Three things learned:

- **A traced picture is inlined in the page.** A `layers` picture rendered
  as `vector` puts its paths in the HTML, and an isometric allotment traced
  to 198 KB of it. Past about 100 KB, promote it with `render: "masks"`.
- **Anything off the key colors fails promotion**, and the model reaches
  for brown baskets and gray paths. Naming the key color for each part in
  the subject ("the basket drawn in solid black") fixed all three failures.
- **A page that stacks a light "paper" on its ground** (an order sheet, a
  crate label) keeps it light on a dark palette by deriving it with relative
  color from the ground, not by a role of its own.

## The professionals set - a hundred simple sites

The last 100 entries in `lib/templateSites.ts` (2026-10-08, seed prefix
`pro-`) are single-page sites for the people who most often need a plain,
credible website: CPAs, bookkeepers and tax preparers, lawyers, mediators
and notaries, realtors, appraisers and inspectors, tradespeople,
clinicians and therapists, coaches, tutors and freelancers. Each leads
with a design no earlier template leads with: every one of batch 14's 44,
and 56 older designs that had only ever been secondary. None has a
picture; the lead design is the imagery, in the hero and at least two more
places, and each layout is taken from an object of the trade (an engraved
banknote, a patent drawing sheet, a lobby directory, an inspection report,
a costume plot, a README). All follow the small-business set's
any-palette rules above, and every page lost nothing under the five
stress palettes when it was written.

They were written in parallel by twenty agents, five pages each, against
one shared `next dev`, and each page was held to a self-check before any
build: the stress palettes fitted by `fitPalette` and measured the way
`e2e/palette-fit.spec.ts` measures (on the root rule's roles, since the
page was not annotated yet), the phone-menu gate, overflow at 390px, ASCII,
every hex in `page.tsx` one of the roles, the lead design drawn three
times, and the Google Fonts answer naming every family. Then one pass
registered, annotated (both codemods) and built them. Things learned:

- **Write the page unannotated and let the codemods do the rest.** The
  root rule declares the roles; `annotate-templates.mjs` moves them inline
  and adds `data-edit-root`, so an author who adds either makes the codemod
  skip the whole page. Of what `annotate-orphan-text.mjs` then reports, the
  footer's "Patterns by <a>Tabbied</a>." is a hundred of the 109 entries
  (text beside a link, left as on every older page).
- **Chromium here reaches Google Fonts only through the proxy**, and only
  when launched with it (`proxy: { server: process.env.HTTPS_PROXY,
  bypass: 'localhost,127.0.0.1' }`) and given a context with
  `ignoreHTTPSErrors`, since the proxy's CA is not in Chromium's store;
  without both every font file fails and `generate-template-shots.mjs`
  refuses every shot. Twenty checkers at once
  still lost random font files and the root layout's Typekit
  (`ERR_TOO_MANY_RETRIES`); those runs were retried, not read as page bugs.
- **A global `td:not([align])` rule** in `styles/globals.css` beats a
  one-class `text-align` on a cell; a template aligns its table cells with
  two classes.
- **Some designs paint with color 0**, not just their ground: `coil` draws
  each ring's hub in it, so a `'transparent'` there leaves the rings with no
  hole. Look at the preview before making color 0 transparent.

## Template screenshots on the cards

Every template has a screenshot in `public/template-shots/<slug>.webp`: the
`/templates` card shows it with the site's live pattern as a tile in the
corner. `lib/templateShots.ts` reads the folder at build time, so a template
with no shot falls back to its pattern.

`npm run build`, then `node scripts/generate-template-shots.mjs [slug ...]`
(no slugs shoots all). A shot starts **below the site's top bar**: a
thumbnail is small, and the brand and nav are the clutter it can least
afford. `contentTop` walks down from y=0 through stacked full-width bars (a
strip, the header, a rule under it; a masthead up to 420px if it holds nav
links; a first bar inset up to 24px, like Orbital's pill) and stops at
anything holding the `h1`. The page is scrolled past the bars, which are
hidden so a sticky one does not follow, and the first 1280x960 of content is
written at 960x720. A page that opens on its hero (Oxbow) is shot from 0.
Committed like the previews, because the deploy build has no browser; reshoot
a template after its hero or header changes, and check a new one's crop by
eye.

**A shot is written only once its web fonts have drawn.** The pages load
their faces from Google Fonts, and a stylesheet that fails to load leaves
nothing to wait for: `document.fonts.ready` resolves at once and the
fallback is photographed. Bogen Papier's card set its Inter headline in
DejaVu Sans that way, and so did others, with nothing to say so. So before
each shot the script marks one visible element per family, weight and style
the page loads from Google Fonts (read off the stylesheet links, since
`document.fonts` is empty for exactly the stylesheet that failed) and asks
the browser, through CDP's `CSS.getPlatformFontsForNode`, what drew it. That
alone misses half the failures: when one weight or style of a family fails
and the others load, the browser fakes it from them (Cerulean's italic was
its upright, slanted), so a web font still drew the text. Any face
`document.fonts` reports as `error` fails the shot too. A failure gets one
reload, then the slug is reported and its shot left as it was.

That check also found a page bug the old shots had hidden: Solstice asked
for `Karla:opsz,...`, an axis Karla does not have, and Google answers such
a request with 200 and silently leaves the family out, so the live page had
never set its body type in Karla at all.

## Share cards - 1200x630, derived at build time

A pattern page's share card is `public/og/patterns/<slug>.jpg`, the brand
panel cut from `public/og.png` beside the design's preview (`lib/seo.ts`,
`patternImage`). They were the 960x960 WebP previews, which the large card
crops to a strip. `scripts/build-og-images.mjs` (`npm run og`, in prebuild
and predev) writes them with sharp from committed files only, no browser
and no fonts, so they are gitignored and the deploy build makes them: about
30 seconds from nothing, nothing at all when they are newer than their
sources. Templates had cards too, their screenshots, until their preview
pages were removed (a template opens in the customizer, one page for all of
them, which cannot carry a card per template); the script clears
`public/og/templates/` if an older build left it.

## The template gallery - a mixed order, pages, and the URL

`/templates` shows 48 cards a page (whole rows at three, two or one
columns, so the last row is never cut short), in the order `GALLERY_ORDER`
in `lib/templateOrder.ts` commits, with the category, the page and the search
in the query string (`?category=food-and-drink&page=2&q=bakery`). Since the 15
October design the hero is "Find your free website template." (in full white,
a step brighter than the shell's text) with the search box in it, flush left
and drawn closer together on a phone so the first cards reach the first
screen, and a card is one link, straight into the customizer (or onto the
person's newest saved site on that template), with the screenshot kept as
the thumbnail. Five things worth not re-litigating:

- **The search matches by word and stem, not substring**
  (`lib/catalogSearch.ts`, `searchTemplates`). A person types the trade and
  the topics name the work, so "plumber" found nothing while "plumbing" found
  Northside Plumbing, and "hair" found Two Chairs Counseling (the 2026-10-15
  guest audit). Both sides go through one `stem`, `TRADE_WORDS` joins the few
  trades that share no stem ("hvac" and heating, "lawyer" and attorney), a
  word still being typed matches the words it starts, and stem matches rank
  first. A group is added to every template holding one of its words, so it
  must never hold a category's name or a word many trades share ("salon",
  "clinic", "school"). A search that finds nothing offers the nearest query
  that does ("plumer" to plumber), then common trades. The MCP tool still
  matches substrings. `lib/templateSearch.test.mjs` holds the audit's terms
  to the real registries.

- **The order spreads the batches, and a batch is a seed prefix.** The
  registries list templates in the batches they were made in, and a batch
  shares a look, so registry order made a page one style repeated. Each
  batch (`art-`, `min-`, `dir-`, `set-`, `bold-`, `img-`, and the first
  five) is shuffled and laid at even, jittered steps along the whole list,
  then neighbors that share a batch, or a category or pattern within two
  cards, are pulled apart. A card at a time was tried first and spent the
  artwork batch (40% of the catalog) slowest, leaving the last page all
  artwork. A new batch of templates should get its own seed prefix, or it
  is spread as part of whichever batch its prefix names.
- **The order is committed and append-only**, so a page keeps its cards,
  and each category's pages keep theirs, when templates are added: a link to
  `?page=3` means the same cards next month. A template missing from
  `GALLERY_ORDER` fails the export, as one missing from the category table
  does, and the error prints the lines to append, already spread among
  themselves; a name no template has fails too, because removing one shifts
  every card after it. The cost is that an addition is spread only through
  itself, so a large batch of one look sits together on the last pages.
  The first 177 were laid out by `spreadTemplates` and frozen as they were
  first published; the fifty small-business sites were appended after them
  (2026-09-26), spread among themselves, the fifty picture-led sites
  (2026-09-27, `pic-`) after those, the hundred professionals sites
  (2026-10-08, `pro-`) after those, and the twenty-four trades that had led
  the gallery (2026-10-21, below) after those.
- **The first cards are picked by hand.** `GALLERY_ORDER` is `GALLERY_LEAD`,
  twenty-two templates chosen for the top of the first page on 2026-10-02
  (fourteen and then eight), then `GALLERY_SPREAD`, the spread above less
  those, which is the part that stays append-only. From 2026-10-15 the lead
  opened with twenty-four everyday trades (the florists, barbers, bakers and
  electricians the gallery's heading then named, Muddy Paws taken from the
  2026-10-02 picks); on 2026-10-21 they left the lead for the end of the
  spread, which put them on the last page and the picks first again.
  Editing the lead moves every card after it, so it is an editorial
  decision, not a side effect of adding templates. The lead is shown in the
  order given and may put two of a batch side by side; the neighbor rule
  (and `e2e/templates.spec.ts`) applies between the cards after it, not to
  the seam, since the spread was laid out without the lead. A slug in both
  lists fails the export.
- **The URL is read after mount, not with `useSearchParams`**, the same as
  the pattern library's `?page=`: `useSearchParams` in a static export
  renders the whole route on the client. The first paint is All, page 1,
  and a deep link moves to its view when the script runs. Defaults are left
  out, so All on page 1 is plain `/templates/`. A chip or a page pushes a
  history entry, and the page numbers are real links. A page past the end
  shows the last page, an unknown category shows All, and so does
  `?category=saved` (or the older `yours`) for a visitor who is signed out.

## The mark, and the font that travels with it

`components/logo/` is the whole of the brand mark: `LogoMark` is the glyph,
two mirrored strokes in `currentColor`, and `Logo` is the lockup that adds the
wordmark. Every masthead draws one of them - the shared `SiteNav` in both its
tones, the admin sidebar, the editor's and the customizer's bars and the
account forms' own shell. Nothing else should draw a Tabbied mark: the four
outlined cells that preceded it existed in three hand-copied variants (a
css-doodle, a CSS grid, and a grid with one cell omitted), and keeping them in
step is exactly the work this component removes.

**The favicons and app icons are pictures of it**, written by
`node scripts/build-favicons.mjs`, which reads the paths, box and stroke out
of `LogoMark.tsx` (and stops if it cannot): run it after the mark changes,
the same way the email lockup is captured from `Logo`. The tab icons
(16-48px and `favicon.svg`) are the mark in ink on a transparent ground,
which is what was asked for and which a dark tab strip all but hides; the
app icons (iOS, Android, the Windows tile) stay paper on an ink tile,
because iOS fills a transparent touch icon with black. Two optical sizes:
the authored stroke is a 0.4px line at 16px, so the tab icons take a
heavier one, while the app icons from 180px up keep the drawing's own
weight.

## The masthead - one bar, two tones

`components/nav/SiteNav` is the site's masthead: the lockup on the left (the
way home, so there is no Home link), Website templates / Patterns / For
developers in the middle (templates first since the 14 October designs made
them the lead, in sentence case in the display face at 15px, underlined on
hover and for the current page), and on the right either "Log in" (bold) or
the person as a pill - the initials in a circle beside two rules - opening a
menu (email, My account, Settings, and Admin for a person whose row says
`role = 'admin'`, then Log out; the item for the current page is ink and
600, the rest grey). My account is only in that menu, never in the middle.
Below 768px the destinations fold into that menu, or behind
a hamburger when signed out. It takes a `tone` (`dark` for the homepage and
the template gallery, `light` for everything else) and a `sticky` flag the
pattern library uses because its rail starts where the bar ends.
`MainHeader`, `AccountHeader` and `GalleryTopBar` are one-line wrappers over
it.

Four things worth not re-litigating:

- **The bar states a height; it does not add up to one.** 80px in both
  tones (the 14 October artboards; 62px light and 67px dark before), 56px
  below 768px - the artboards' own bars, measured. Vertical padding plus
  whatever the right-hand slot happened to be drew it taller than the design,
  because the circle rather than the lockup was the tallest thing in the
  row. A stated height also keeps the bar from changing height when the
  session resolves, and it lets the 42px account pill sit inside the
  artboards' bar rather than setting it. `--gallery-bar-h` in
  `SelectPattern.module.css` is the same number: the library's rail is fixed
  below the bar, so the two have to agree.
- **Below 768px it is pinned**, on every route and in both tones, which is
  why `--n-bg` exists - the bar is otherwise transparent and takes whatever
  the page is. At those widths the destinations live *behind* this bar, so a
  bar that scrolled away would take the site's navigation with it. **The
  dark tone is pinned at every width**, on the designs' ink ground
  (`rgb(14 14 19 / 0.85)` under a 14px blur, with no hairline), since the
  homepage and gallery artboards both draw it that way; for the light tone
  the `sticky` flag stays a page's own choice.
- **GitHub is in the footer, not the bar.** The artboards put three
  destinations and the account up top and everything else in `HomeFooter`;
  the docs joined the bar later as its last destination, first as "React
  Component", then "Developers" and now "For developers", the `/docs`
  landing page, which lights for every page under it. The footer, since the
  14 October designs, is one line (the lockup, the same three destinations
  and "Log in", or "My account" for someone signed in) over the copyright,
  in a `light` tone under the homepage and `dark` elsewhere. Under the docs
  (`developers`) a line between them lists each docs page (`DEVELOPER_LINKS`
  in `HomeFooter`); a new docs page joins that list and the landing page's
  cards. GitHub is a mark at the left of the bottom line, before the
  copyright and the legal pages, which the design's footer leaves out and
  this one keeps: the Template License is linked from everywhere. The
  Octocat is `components/GitHubMark`, one copy for the footer, the docs
  pages' GitHub links and the sign-in button. The bar used to carry a
  different set of links on every page, which is what one component ends.
  Studio is in neither: the generation flow is held back from the first
  launch (see below).
- **It renders the signed-out chrome until a session says otherwise, unless
  this browser was signed in last time.** The export cannot know who is
  looking, and most visitors are nobody; a ghost in the right-hand slot for
  everyone while the session resolves would leave the phone layout with no
  menu at all until the fetch returned. But a signed-in person saw "Log in"
  flash to their initials on every page, so `useSessionUser` keeps a hint in
  localStorage (`SESSION_HINT_KEY`) and a script inline in the bar marks it
  `data-session="likely"` as the page is parsed, which swaps "Log in" for a
  placeholder circle; state keeps it until the session answers. Only a
  browser with the hint gets the ghost, and a wrong hint costs one fetch.

**A link to the page already open goes back to the top.** Next's router
treats a click on a link to the current URL as a navigation already done and
does nothing, which made the footer's "Docs" on the docs page look broken. The
masthead's lockup, its destinations, its menu's items (the only way to the
destinations below 768px) and both footers use
`components/SamePageLink`, which scrolls to the top instead (smoothly, unless
reduced motion is on) and drops a `#section` the docs' contents rail left in
the address; a modified click, a different query or a link with its own
fragment is still Next's. `e2e/smoke.spec.ts` covers each kind.

The stroke is authored at 17 units in a 391-unit viewBox, which is what keeps
it hairline at the ~20px the navs draw it at. Scale the box, never the stroke.

**The wordmark's font is declared by `Logo` itself**, not by a route and not
by the root layout. `plexMono` and `ebGaramond` are applied by the routes that
use them; the lockup is in a dozen mastheads and in none of the 377 template
pages, so the component that draws the word is the only place that knows
where the font is actually read.

The root layout was tried first, and is the trap. A class on `<html>` rides
onto every template page and into the HTML package derived from it, where
`trimUnusedRules` ships a stylesheet cut to the classes the markup uses - so
the packaged page carried a class with no rule behind it.
`e2e/templates.spec.ts` is the gate that caught that, and it is the shape of
every other silent rot in this file: the build stays green and the download
quietly carries residue.

## The 17 September updates - a random spread, a masonry, one action

Sy's second set of notes, applied. Six pages moved; the decisions that are
not obvious from the diff:

- **"Random per pattern" is the gallery's default, and it lives in the
  palette store.** `RANDOM_PALETTE_ID` sits in `activePaletteId` beside a
  saved or library id, because it is chosen from the same list. It names no
  colors: `SelectPattern` draws one library palette per card
  (`lib/randomPalettes.ts`, a seeded shuffle keyed by the card's place in the
  whole catalog, so a page change keeps each design in its palette), and the
  seed is the session's - drawn after mount, never during render, and kept
  until the option is chosen again, so coming back from the editor shows the
  cards as they were. `resolveActivePalette` returns null for it, which is
  what makes a bare editor visit open in the pattern's own colors; a card's
  link carries its palette instead, and the editor looks the linked colors up
  in the list so the row lights. `fitToColorBounds` cuts or pads a palette to
  what the pattern can take, for the card and the link alike.
- **The masonry is the grid's own dense placement, plus one JS step.** Every
  card is one column wide and three, four or five 52px rows tall; with
  `grid-auto-flow: dense` each lands under the shortest column, which is
  masonry. `flushGridBottom` then stretches the lowest card in each column to
  the last row line, written as the `grid-row` shorthand: an inline
  `grid-row-end` alone is ignored when the class already sets the start as a
  span, which is exactly how the first version of it did nothing.
- **No "New palette" button anywhere.** The pencil on any row opens the
  editor, and saving a library palette's edit is how a new one is made; the
  editor's desktop rail keeps its "+ New palette" text, the only place the
  design still draws one.
- **Shuffle shuffles the layout.** The three scopes (layout, colors, both)
  and the remembered default are gone with `shuffleActions.ts`; the colors
  are chosen from the list under the swatches. Grid density is a slider
  from 0 to 1 over the cell size (see "The editor's density" below), read
  out as that number; the plate's caption names the grid it resolves to.
- **The editor on a phone: no caption, no export sheet, a strip and a sheet.**
  Export is the same dropdown as the desktop. The palettes are the first
  thirty (and the one in use) in a swipeable row, and "View all" opens
  `PaletteBrowser` in a fullscreen `Dialog`; the rail search is desktop only.
- **There is no template preview page any more** (2026-10-17). It had
  one action, "Use this template", a menu of Customize and the two original
  downloads; a template now opens straight in the customizer, from the
  gallery and the homepage alike, and the customizer's Download menu holds
  the original zips. The customizer's "Open in new tab" (in the canvas's
  browser bar, and in the top row on a phone) shows the site alone, as it
  stands. Its page was `app/templates/[slug]/`, and its address is a 404
  now, with no redirect: few people will have kept it, and the gallery is
  one click from anywhere. The license texts that named it as where a
  template is got (the live pages' notice, `llms.txt`, each download's
  `AGENTS.md` and `index.html` comment) name the customizer,
  `/studio/customize/?slug=`, instead. The editable generator reads
  template names from `out/studio-index.json`, which is where the page's
  `tabbied:template-name` meta used to supply them.
- **Popups are portaled, so they carry their own tokens.** The preview's
  menus and the customizer's are rendered under `<body>`, outside the page
  wrapper that declares `--s-*`; a `font:` or `background-color:` naming an
  undeclared token is invalid as a whole, which is how a sign-in card's
  "Log in" pill once lost its background. Each popup class redeclares what
  it reads.
- **The customizer: Save in the rail, no Reset palette, no editor on a
  phone, no download gauge.** Save is at the foot of the rail beside the
  controls. Since the 14 October design there is no bar: the rail is on the
  right, as the pattern editor's is, headed by the site's name at 40px
  (wrapping, with a pencil that turns it into the rename field), and the way
  back and Download are a row over the canvas (`CustomizerBar`), with no
  account menu, since the customizer needs no account. The template's own
  palette row is the reset. Below 768px the rail is hidden, with the site
  full bleed to preview and download; the canvas-first layout that pinned the
  page at half the viewport is gone, and so is the notice that sat over the
  page (17 October). The Download menu says it instead: on a phone it is
  always "Choose a format" for the original, over a line saying what a
  larger screen is for. On a wider screen it is that same choice until there
  is a customized version (a change on the canvas, or a saved site), then
  "Customized version" over "Original" (`customized` in `StudioSite`).
- **The account overview is "Your templates"** (the 14 October designs,
  after the 23 September ones). A card counts the saved templates ("No
  limit on saves or downloads."); beside it the AI card ("Not yet
  available", a hatched track, a sentence about a later release). Under them
  the saved sites as a table: name and template, when it was last saved and
  when it was made, a Download menu (the customized version, then the
  original's HTML and React) and "Keep editing", which opens that site. Then
  "Customize another template", leading to the gallery. There is no account
  sub-navigation: pages beyond the overview (settings, sites) carry one
  "Account overview" link back, and the downloads history page is gone.

## Comparing against a Claude Design export

The designs arrive as `*.dc.html` pages with inline styles, and the inline
values are the spec: read a size, weight or color from the source, and
compare it with `getComputedStyle` on the site, not by eye. Two things make
their pixels lie. The 24 September export (and the 14 October one) bundles a
`fonts/ProximaNova-Regular.otf` that is in fact the Bold cut, so every
Proxima Nova weight in those artboards draws bold whatever the source says;
the site follows the source's weight (400, 500), not the render. And the
pages load React and Babel from unpkg at runtime, so they render blank
wherever that host is unreachable; serve those scripts locally to see them.

## The editor's density - one number, the cell's size

`density` is a number from 0 (coarse) to 1 (fine), in the package and in the
editor alike, mapped onto the cell sizes the editor's original 360px plate
drew at its five stops: `cellPx = 360 / (2 + 8 * density)`, so the former
integer levels 0..4 sit at 0, 0.25, 0.5, 0.75 and 1, and 0.5 is the 60px cell
most designs open at (`densityToCellPx` in `sizing.ts`;
`agent-outputs/20260922-remove-aspect-ratio-plan.md` has the discussion). The
aspect ratio picker stayed; only the grid control changed. Five things worth
not re-litigating:

- **Density is a cell size in px, not a count.** The editor derives the
  grid from its plate at that cell (`deriveGridForBox`, the same derivation
  `fit: "grid"` runs on a container), so a wider stage shows more cells at
  the same density, and the copied snippet's `density={0.5}` draws in an
  embed the cells the plate showed at the size it showed them. A count along
  the long edge would keep one picture on every screen, and the snippet
  could not then say it honestly, because the package's unit is px.
- **The grid is not a link parameter.** A share link carries `density=`,
  and a `grid=` parameter is ignored like any unknown one. A design's
  authored grid default only sets the density it opens at
  (`densityFromGrid`, the long edge against the original 540px plate). The
  grid option's slot in `optionValues` is inert and never reaches the URL
  or the snippet.
- **Expand pins the grid.** Same seed plus a different `cols x rows` is a
  different arrangement, so expanding the plate holds the grid it showed
  and scales the cells; a ratio change, a density change or a collapse
  releases it. A plain window resize re-derives, as every embed does.
- **The rescale is a breaking change to a shipped prop**, made without a
  compatibility path: a `density` above 1 clamps to 1 (36px cells), and
  nothing warns about it. Every call site in this repo migrated level n to
  n / 4 in the same change.
- **The plate is clipped, the way a `fit: "grid"` field is.** The plate is
  the ratio's box; the canvas drawn in it is that box snapped to whole,
  square cells (`snapCellToBox`, the arithmetic `applyGridSnap` runs on a
  container) and the frame clips the sub-cell overflow. Drawn at the box's
  own size, a plate of any ratio but the grid's has fractional, oblong
  cells: a 3:2 plate at 15 x 10 drew 58.2px tracks with a hairline seam
  down every column, while 1:1 happened to land on 60. Both exports are cut
  to the plate (the PNG on a canvas, the SVG through the converter's `clip`
  option), so the file is what the stage showed, at the ratio that was
  picked.

## The homepage - templates first, its own shell, and a hydration rule

Since the 14 October designs (Sy's note: make website templates the hero and
patterns secondary) the homepage leads with templates, and since the 15
October one the carousel of trades is the hero: "Free website templates for
every trade." over "Pick your template" on the dark ground, the slides under
it (a trade and who it is for, a photograph of the work, a real template in
front), and "The world still runs on skilled hands." beside the dots. Then
a template recolored from a toolbar ("Make any template your own."),
patterns ("Good patterns go beyond websites."), the developers, the
questions and a last way in, over the light footer. The two windows and the
row of trade tabs the hero had before are gone, and so are the carousel's
category chips. Below 700px every section is drawn closer together (64px
above and below, the hero 28px and 44px), so more of each shows on a phone,
and since the 17 October design the headline is sized from its column
(`min(42px, 100cqw / 10.2)`, the hero's head being a size container) so it
holds two lines on any phone, and the slides are 6:5 with a tighter caption.
It is built from one component per section in `components/main-page/`
(`HomeHero`, `MakeItYours`, `BeyondWebsites`, `ForDevelopers`, `HomeFaq`,
`HomeCta`), reading `HomePage.module.css`'s tokens.

**Every template the homepage shows is a real one, and opens it.** The
design drew fictional businesses as mockups (Lumen, Kettle Plumbing, Ashby
Plumbing, Studio Nova), several of which were not templates and some of
which named a different one, and the carousel's arrows searched the gallery
rather than opening what the slide showed; the 2026-10-15 guest audit
clicked "Ashby Plumbing" and landed on Northside Plumbing. Four things keep
it honest:

- **`homeData.ts` holds only the editorial choices**: each slide's
  template, photograph, trade and sentence (the design's copy: "Art &
  design", "For tattoo studios, illustrators and independent artists."),
  and the demo's template, palettes and designs. `homeShowcase.ts` resolves
  the rest on the server from the registries and the screenshots, and
  throws on a slug no template has or one with no screenshot, so the export
  fails before a card can lead somewhere else.
- **The site in front of a slide is the template's screenshot**
  (`public/template-shots`, above), a link into the customizer
  (`/studio/customize/?slug=`) like the slide's arrow, and a reshoot reaches
  the homepage too. The first slide's pictures load with the page; the rest
  are lazy.
- **The carousel's "Set in" chip is the face the template's h1 is set in**,
  and the demo toolbar's first pattern is a strip of the pattern its
  template wears, in its colors: both captured off the live page by
  `scripts/capture-home-showcase.mjs` into `homeShowcase.json` and
  `public/images/home/strips/`, committed because the deploy build has no
  browser. Run it after `homeData.ts` names a new template (it reads the
  slugs from that file); until then the chip names no face and the strip
  falls back to the design's catalog preview in its own colors. It needs
  `MOCKUP_CHROMIUM=/opt/pw-browsers/chromium` in the cloud container, and
  takes `--base http://localhost:3000` to read a dev server instead of
  `out/`.
- **"Make any template your own" is the customizer in miniature, not a
  picture of it.**
  The window is the template's packaged download in an iframe, drawn by the
  Studio's same-origin runtime and recolored by the same engine
  (`buildPreviewDocument`, `fitPalette`, `planEdits` and `rehydrate`), laid
  out at 1280px at every width and scaled down (a phone got 800px until 18
  October, where Live Wire Electric's hero stacked and its pattern fell below
  the window, out of sight of the toolbar that changes it). It loads when
  the section nears the screen, costs nothing before, and shows the
  screenshot until the page has drawn and wherever the package cannot be
  fetched, which includes `next dev` before a build. A pattern choice puts
  one design on every field; the template's own row puts each field's
  authored slug, seed and options back, which a plan can do without
  rebuilding the frame. The frame is `inert`, and a link laid over it (a
  link may not hold an iframe) opens the template in the customizer.

Two faces load through `next/font` for this page alone (`homeFonts.ts`):
the mono at 500 for the labels and the wordmark's serif at 500 for the line
under the carousel, each a family holding only that weight, since the
masthead preloads the others on every route. The mockups' six display faces
went with the mockups.

`/templates` and the docs keep the older dark editorial token set
(`components/main-page/home.module.css`, read as `var(--h-...)`): the
template gallery wraps itself in it so its masthead, cards and footer read
from one set, and so does `/docs/react`, as a light section of that shell
(below). Every other route renders the masthead in its light tone; the legal
pages and the 404 are the older light theme and end in `components/Footer`.
Nothing here is global: the tokens sit on the page wrapper, not on `:root`,
so restyling one page cannot reach another.

**The docs pages are the design's light section, not a third theme.**
`DocsShell` (every page under `/docs` but `/docs/mcp`, which draws the same
parts inline) wraps the page in `home.home` plus the two fonts, draws the
masthead in its light tone over a white `.paper` wrapper, and ends in
`HomeFooter`, which brings its own dark ground; the light tokens the homepage
declares for its inset sections (`--h-paper`, `--h-ink`, `--h-teal`, the
paper rule and well) are what the article reads, and the code panels are the
dark shell turned back on (`--h-bg`, `--h-card`, mint for strings, cyan for
keywords). Two things about it:

- **The code coloring is a tokenizer, not a highlighter**
  (`components/react-docs-page/highlight.ts`): comments, strings, a short
  keyword list and JSX tag openings, scanned left to right so an apostrophe
  in a comment never opens a string. It runs at build time over the page's
  own samples and leaves anything it is unsure of plain. Do not reach for a
  grammar library to color a dozen snippets.
- **The section numbers come from the `SECTIONS` array**, in the contents
  rail and above each heading alike, so reordering a section renumbers both;
  a heading that is not in the array has no index and no rail entry, which is
  the cue that it was forgotten. The six setup pages share one array,
  `SETUP_SECTIONS` (below). The Developers landing page has no array, no
  rail and no numbers (`DocsShell layout="wide"`): its parts are choices,
  and "01 Choose your setup" read as the first of four steps.

Three things worth not re-litigating:

- **Nothing random in a render.** A `Math.random()` call during render
  makes the prerendered HTML disagree with the first client render and
  hydration blows up, so anything that varies starts from `seededRandom()`
  in `homeMotion.ts` (the same one on the server and in the browser), and
  only what runs after mount may use real randomness. The same trap catches
  module-scope constants: a `Math.random()` at the top level of a module runs
  once per process, which is not once per page.
- **Every figure is derived.** `lib/siteCounts.ts` counts the presets, the
  template sites, and the palette library; the hero's "N free templates,
  patterns included." and the page's description read it. It is
  server-only on purpose - counting the keys of `patterns` in a client
  component would ship the whole catalog to the browser to learn one number.
  `e2e/smoke.spec.ts` asserts the count is the same in both places rather
  than pinning the value.
- **Reduced motion stops all of it.** The hero carousel's clock is its
  active dot's fill: the slide advances when the fill's animation ends, so
  the stylesheet's `@media (prefers-reduced-motion: reduce)` override,
  which removes the fill, is what stops autoplay (and the pause button is
  not drawn). Every transition has the same override. A carousel that
  merely slows down is the failure this guards against.

IBM Plex Mono and IBM Plex Sans are loaded by `next/font` (`lib/fonts.ts`)
**in the page**, not the root layout, so only the routes that use them preload
them. The two sans split by role, as the artboards do: proxima-nova, from the
layout's typekit link, sets display type (headings and the masthead), and
Plex Sans sets body and UI copy, buttons included.

## The platform tier - auth, generation, media

`worker/` is no longer two routes. `/api` now carries better-auth over **D1**,
Studio's generation endpoints, and **R2** media, and the site gained
`/sign-in`, `/sign-up`, `/account`. Two datastores, deliberately: D1 for
everything stateful, R2 for bytes. Everything is still a static export;
everything stateful is a `fetch` to `/api/*` on the same origin, which is the
property that makes the session cookie work with no CORS surface at all.

```bash
npm run dev            # site on :3000, with NEXT_PUBLIC_API_BASE set
npm run dev:api        # the Worker on :8787 - run both
npm run db:migrate     # apply worker/migrations to the local D1
npm run stub:ai        # a local OpenAI-shaped upstream on :8788
npm run test:worker    # workerd, over local D1 and R2
```

**No binding declares an id, deliberately.** Wrangler provisions a binding
whose id is absent and looks one up whose id is present, so a placeholder is
strictly worse than nothing: it turns "create this for me" into "find
0000...000f", which fails the deploy with a `10041`. Local dev and the tests
simulate both bindings either way.

**There is no KV, and that is the second lesson from the same deploy.** It
briefly held three things - the session cache, the burst counters, and dev
mail - and none of them needed it. The counters in particular were *wrong*
there: Workers KV permits one write per second to a key and throws on the
second, so a client sending two requests in a second (exactly the burst the
limiter catches) turned the intended 429 into a 500, and with no
compare-and-set the count could only ever be approximate. In D1 the rollover
and the increment are one atomic statement, the count is exact, and the table
cannot grow past one row per user per endpoint. (The one gate keyed by
address rather than user, `POST /api/events`, sweeps its ended windows as it
goes; see "Free downloads".) Sessions moved to
better-auth's `cookieCache`, which beats a second store by removing the lookup
rather than relocating it.

Provisioning cannot do the schema, and neither does a deploy: **every
migration under `worker/migrations` has to be applied to production by
hand or by the deploy command**, not only the first. `npm run deploy` runs
`db:migrate:remote` before `wrangler deploy` for that reason; a Workers
Builds project that deploys with its own command needs
`npx wrangler d1 migrations apply tabbied --remote` in it too. The failure
when this is skipped is exact and misleading: the routes that touch a new
table answer 503 ("The database schema is behind this deployment") while
everything around them works, which is how "Make this one" read as a
broken model call when 0003 had never reached production. `GET /api/health`
reports `schema.expected` against `schema.applied` (read from wrangler's
`d1_migrations` ledger), and `status: "degraded"` there is the whole
diagnosis. Only *behind* is degraded: a database ahead of the deployed code
(a migration applied before the build that reads it, the safe order, as 0009
was) reads `ok`, and the 503 relabeling follows the same rule. Then `wrangler secret put BETTER_AUTH_SECRET`. Until that secret
exists `/api/auth/*` answers 503 and nothing else changes, the intended
degradation, not an outage. `.dev.vars` is gitignored;
`.dev.vars.example` documents the shape.

Things worth not re-litigating:

- **`worker/db/schema.ts` is the source of truth and `worker/migrations` is
  emitted from it** (`npm run db:generate`). better-auth's four tables are
  transcribed from its own `getAuthTables()` output rather than guessed - run
  it after an upgrade, because a field added or dropped upstream is a
  migration here. `account.issuer` was both: 1.7.0 required it, and 1.7.3
  stopped writing it, so the NOT NULL column failed every sign-up until
  migration 0010 dropped it. better-auth checks the schema at startup since
  1.7.3 and logs "Drizzle schema mismatch" when the two disagree.
- **`buildAuth` is a factory**, for the same reason `buildServer` is on the
  MCP side: an isolate is shared across requests, so capturing bindings in a
  module-scope singleton works locally and breaks under concurrency.
- **Two ceilings, both exact.** `lib/ratelimit.ts` is a short window that stops
  a script spending a day's budget in ten seconds; `lib/quota.ts` is the daily
  ledger, summed per user per endpoint per UTC day. Text and images are capped
  separately, because they cost differently by an order of magnitude.
- **`trustedOrigins` trusts any loopback origin in dev, not a list of ports.**
  The site is :3000, the Worker :8787, `npm run preview` picks its own and a
  test harness another again; a hardcoded pair rejects every port it does not
  name as "Invalid origin", which reads like a bug in the sign-in form.
- **Secrets are typed optional and each feature degrades on its own.** No
  `AI_API_KEY` and the endpoints answer from the matcher; no `RESEND_API_KEY`
  *in dev* and the verification mail is written to KV instead of sent (which
  is how the e2e flow reads a link back). In production that same branch
  throws - a silently swallowed verification strands the account.
- **Provider buttons come from `/api/auth-providers`, not from the form.**
  `configuredProviders()` lists the social providers the Worker actually
  holds ids for (Google, Apple, GitHub), and the sign-in form draws a button
  per answer. With no Worker behind the export the request fails quietly and
  the form is email and password. A button for an unconfigured provider is
  one that 500s on click, which is the thing this exists to prevent.
- **A person's own generations are listable, like their sites.** `GET
  /api/studio/generations` is session-scoped and carries the three directions'
  names and palettes (never the copy); the account overview merges it with
  `/api/studio/sites` into one history. The no-listing rule is about anonymous
  enumeration by id, not about a person's own rows.
- **A correlated subquery in a single-table select must qualify its columns
  by hand.** drizzle renders `${user.id}` as a bare `"id"` when the outer
  query has no join, and inside `(select count(*) from site where ...)` that
  resolves to *site*.id - every count came back 0 and nothing errored.
  `${site}.user_id = ${user}.id` spells the tables out; the same pattern with
  a join in the outer query happens to work, which is why it looked fine on
  the generations list and not on the users list.
- **A miss under `/api` is `api.all('*')`, not `api.notFound()`.** A sub-app's
  notFound handler is not used once it is mounted with `route()`, so the
  request falls through to the asset handler and answers an API client with
  the marketing 404 page.
- **`createAuthClient` gets no `baseURL` in production.** A relative
  `/api/auth` looks equivalent and is not: the client validates the URL at
  construction, at module scope, during the export - where there is no origin
  to resolve it against. That threw the prerender of every page importing it.
- **The session type is narrowed once**, in `lib/authClient.ts`. better-auth
  infers it from the *server* config, which lives in `worker/` and is outside
  the site's tsconfig on purpose, so the client types `data` as `never`.

## Free downloads - an account is for saving

Since 14 October 2026 (Sy's note and the 14 October designs) every template
is free to customize and download with no account: the gallery's cards open
the customizer, its Download menu is the same for everyone, and the only
thing that asks for an account is Save. It replaced
the beta's five templates per account (choosing, the claim on download and
on the first save, "Request more" in two rounds, the admin's grants); the
founders framed it as an experiment to measure, so the admin overview counts
what it changes. Five things worth not re-litigating:

- **Downloads are counted where the bytes leave, not gated.** `/downloads/*`
  stays in `run_worker_first`: `GET /downloads/<slug>-<format>.zip` logs a
  `download` row (`user_id` null when signed out; migration 0011 rebuilt the
  table to allow it) and serves the zip through `env.ASSETS`, and a miss
  gives the row back (a 304 is not a miss). A HEAD or a Range resuming past
  byte 0 is served and writes nothing (`takesCopy`). The session is read only
  to name the person, and an auth failure of any kind logs the download as
  anonymous rather than refusing it. The customizer builds its download in
  the browser from these same zips and says what each fetch is for
  (`?for=`, `lib/studioDownload.ts`): `customized` is the zip the person's
  copy is made from, a download plus a `download-customized` event the
  Worker writes beside it; `build` is the HTML package a customized React
  project reads its result from, served and not logged. Until 2026-10-15 a
  customized React download counted as two downloads and none said it was
  customized. The overview shows the customized share, a downloads chart
  and the range's ten most downloaded templates, and `/admin/downloads/`
  (`GET /api/admin/downloads`, over a range: see "The admin's range and
  charts" below) every template's: its downloads split by guests (no
  account) and signed in, by HTML and React, how many were customized, and
  when it last went out, with the site's totals, three charts (by who, by
  format, customized or not) and a CSV of the table. Templates with none in
  the range are a toggle away, and a slug downloaded that the catalog no
  longer has is listed as retired rather than dropped.
- **The customizer's counts are a beacon, `POST /api/events`.** A closed list
  of kinds (`lib/events.ts`): `customize` (the customizer opened on a
  template), `save-gate` (a signed-out Save asked for an account) and
  `gate-save` (the edits stashed at that gate were saved after signing in).
  It is unauthenticated, so it is burst-limited per address through the same
  D1 window as everything else, and `sweepExpired` clears ended windows so
  the per-address rows do not pile up. The admin overview reads it with the
  download log, over its range (30 days unless asked): downloads (and how
  many with no account), customizer sessions, new accounts and how many
  began at the save gate, and saved templates, which is a total. Visits are
  Cloudflare's Web Analytics, not ours.
- **The save gate stashes the draft, in localStorage.**
  `components/studio/SaveGate.tsx` offers a free account or a log-in; either
  link writes the draft (`lib/pendingSave.ts`, a week's life, one template)
  before it leaves, and the account forms carry `?intent=save` (their copy
  says the edits carry over) and `?next=` back to the customizer, through
  the confirmation email too (`/verify-email/?next=`, which goes on once the
  link has signed the person in). The customizer puts a stash for its
  template back on the canvas once the session has answered, and saves it at
  once if there is one. localStorage rather than the address: a document is
  too long for a query string, and the confirmation link opens a new tab.
- **The beta's tables are history, not dropped.** `template_choice`,
  `template_request` and `template_grant` stay declared in the schema with
  their rows; nothing reads or writes them, and no migration removes data.
  Their routes, mails, dialogs and the admin's Requests page are gone; the
  commit that removed them is the way back if the experiment is reversed.
- **What a person has saved is read from their sites.** `lib/savedTemplates.ts`
  reads `GET /api/studio/sites` once per page: the gallery's "Saved (n)"
  chip (`?category=saved`; the old `yours` still opens it) and badge, the
  preview's Customize (the newest saved site on that template, else a draft)
  and the account overview's table all come from it. A person with several
  saved sites on one template has several rows on the account page.

Migration 0011 has to reach production before the code that writes a null
`user_id` or an event deploys (`npm run deploy` runs it first). With the old
schema an anonymous download's row cannot be written: the zip is still
served, since counting never refuses a download, but it goes uncounted, and
`/api/events` answers 503 like any route on a table that is not there.

Mail itself (Resend, `MAIL_FROM`, the DNS records and what
`/api/health` reports) is `docs/email.md`.

## The admin's range and charts

The overview and the Downloads page open on a row of presets (1 day, 7, 30
and 90 days, 1 year, all time) and a Custom pair of UTC dates, and every
figure, chart and table under the row reads that one range
(`components/admin/RangePicker.tsx`). Four things worth not re-litigating:

- **The Worker decides the window, the page only labels it.** Both routes
  take `?period=1|7|30|90|365|all` or `?from=YYYY-MM-DD&to=YYYY-MM-DD` and
  answer with `range` (`worker/lib/range.ts`): a day preset is the last N
  UTC days with today included, so its bars and its totals count the same
  rows and add up; 1 day is the running hour and the 23 before it; all time
  starts on the day of the first row; a custom range is whole days, both
  ends included, cut off at the end of today. A bad pair, a date that does
  not exist, or a range that starts tomorrow is a 400. Until 2026-10-22 a
  period was a rolling `now - N days` while its chart drew calendar days, so
  the two disagreed at the edges.
- **The span picks the bar.** An hour up to two days, a day up to 92, then a
  week, or as many weeks as keep a chart to 104 bars. A series is the bars
  that have anything, numbered from the range's start (`barOf`, an integer
  division in the SQL); the page fills in the empty ones and words each
  (`components/admin/range.ts`). All time used to be charted over its last
  90 days only.
- **Each bar reads out on hover and on focus** (`components/admin/BarChart.tsx`).
  The column is the target, not the painted bar, so a day with one sign-up
  is as easy to point at as the busiest; the chart takes focus once and the
  arrows walk it; the readout lists every figure behind the bar (the growth
  chart's new accounts, how many started from a save, and the running total
  from `usersBefore`). A screen reader gets the chart as an image whose
  label lists the bars with anything, and the readout as a live region.
- **A new range holds the last answer, dimmed** (`useAdminData`'s `stale`),
  rather than blinking to "Loading..." and back. The overview's old
  fixed-window fields (`downloads30d`, `topDownloads7d`, `signupsByDay`, ...)
  are gone, not kept beside the new ones: the page and the Worker deploy
  together.

## Studio - matching, then generating

**The generation flow is unlinked for the first launch, and the code is all
still here.** `/studio`, `/studio/results` and `/studio/preview` build, export
and answer at their URLs; nothing on the site points at them. So does every
`/api/studio/*` endpoint and every cap in `worker/lib/quota.ts`. What went was
the links: the footer's "Studio", the account overview's "+ New Studio
request" and its generation history, `AuthForm`'s and `PasswordForms`'
post-sign-in default (now `/account`), the shared page's way out (now
`/templates`), and Pictures and Usage in the account nav - both of those
pages exist only to serve generation, and every cap belongs to one of its
endpoints, so with the flow held back they would report a feature nobody can
reach. Putting it back is adding those links again, which is why none of the
routes were deleted.

The customizer is **not** part of this. `/studio/customize/?slug=` and
`/studio/site/?id=` are the template customizer, they make no model call, and
they stay reachable from the gallery, the homepage and the account.

The rest of this section describes the flow as built, for when it comes back.

`/studio` takes a description of a business and `/studio/results` answers with
three template sites. Studio answers with what the repo actually has: 377
finished template sites, each on one of the 382 patterns and one of the 437
palettes, each with a real page and a real zip. (The AI tier this was designed
against - `agent-outputs/20260827-studio-ai-plan.md` - has since landed; see
below. The matcher was not replaced by it.)

- **`lib/studioMatch.ts` is pure and isomorphic; `lib/studioDirections.ts` is
  server-only.** The index - 377 entries of names, palettes and vocabulary - is
  built at build time and passed to the client as plain data. Importing the
  catalog (490 KB) or the template data into the browser to match against it is
  the thing this split exists to prevent.
- **Everyday words are mapped onto the closed catalog vocabulary**
  (`packages/tabbied/scripts/catalog-vocabulary.mjs`), and moods are scored by
  *votes*: "warm, earthy, friendly" is three words asking for `organic` and
  outranks one word asking for `technical`. Scoring presence rather than votes
  put a deep-sea research site at the top of a warm-and-earthy query.
- **The description travels in the query string**, so a result is refreshable
  and shareable, and the match is a pure function of it. Ties break on a hash of
  the text, which is what makes an empty or unmatched description still return a
  stable spread rather than the same three every time.
- **Every card leads somewhere that exists**: Preview to `/templates/<slug>/site/`,
  Download to `/downloads/<slug>-html.zip`. `e2e/smoke.spec.ts` fetches each
  preview href and asserts a 200 - that guard is the whole difference between
  this and the mockup it came from.

**The AI tier landed, and the matcher was not replaced by it - it became
candidate assembly.** `POST /api/studio/directions` runs the same scorer
server-side, puts the top dozen in the prompt, and builds the response schema's
slug enum from exactly that dozen, so an invented template cannot survive
validation. The answer is validated against the same zod schema, then once more
after a repair retry carrying the validation errors; a second failure falls
back to the matcher's own three (`source: 'matched-fallback'`, which the page
says out loud) rather than erroring.

**Text goes to `${AI_BASE_URL}/responses`, not `/chat/completions`.** The
Responses API is what OpenAI recommends for new work, and it is the only one of
the two that carries a turn forward: the repair retry quotes the rejected
response as `previous_response_id`, so it sends the correction alone against a
context that still holds what the model just wrote, and the id is stored on the
`generation` row so a revision can continue the document a user kept. Four
things that shape follows from:

- **Reasoning tokens are output tokens.** `max_output_tokens` is spent thinking
  *before* any message is emitted, so a cap sized for the old
  `max_completion_tokens` comes back `status: "incomplete"` with no content -
  which reads exactly like a broken upstream. `respondJson` names that case;
  `AI_REASONING_EFFORT` (omitted entirely when unset, because a non-reasoning
  model rejects the field) and the cap trade against each other.
- **There is no `choices[0].message.content`.** The answer is an item in an
  `output` array that also carries reasoning items, so it is walked, and a
  `refusal` part is reported as a refusal rather than as absence.
- **Continuity is an optimization, never a dependency.** `store: true` is what
  makes an id resolvable - and means prompts and answers are retained upstream,
  which is a deliberate trade. An upstream that stores nothing returns no id and
  both callers restate in full, so `responseId` is nullable and a stale one is a
  cache miss. The document in `generation` stays the source of truth: a shared
  `?g=` link is read by someone with no session and no upstream context.
- **Images stay on `/images/generations`.** The Responses API's
  `image_generation` tool would put a reasoning model in front of every image
  whose job is to rewrite a prompt `docs/image-pipeline.md` tunes deliberately,
  and bill the rewrite. Two endpoints, two failure modes, one metered call each.

- **The matcher remains the signed-out path**, unchanged and Worker-free:
  `?q=` still means matched and is still a pure function of the text. `?g=<id>`
  means generated, because an LLM answer is not reproducible - so shareability
  moved into storage. The id is the capability; reads need no session, writes
  check ownership, and there is no listing endpoint to enumerate.
- **Palettes are the one field the model authors freely**, so they are checked
  against the palette library's two rules and repaired deterministically with
  `tabbied-templates`' own color math. Shorthand hex is expanded first -
  `#fff` and `#ffffff` are one color, and comparing them as strings let an
  invisible ink get "repaired" into a color nobody chose.
- **Imagery is lazy, idempotent and separately capped**: one image per
  direction, on request, never three up front. `gpt-image-2.6-flare` emits real
  alpha, which is why this reaches one vendor and not two
  (`docs/image-pipeline.md`).
- **One image model everywhere; only the offline scripts batch it.** The Worker
  generates on `gpt-image-2.6-flare` (`AI_IMAGE_MODEL`) at `quality: "low"` on
  a transparent background, the same model and settings as the offline
  pipeline, the mockups and the explainers (see "Generated images" near the
  top). The offline scripts send their requests through the Batch API at half
  the price; the Worker cannot, because a person is waiting for the picture.
- The artboard's **photo upload** waits on `/api/uploads`; the **spinner** it
  drew for a synchronous match is now real, because generating is a real call.

**A generated direction now reaches the template**, which is what makes
Preview more than a link to somebody else's website. The model authors a brand
name, a headline, a tagline and a palette; `/studio/preview/` applies them to
the template and shows the result.

- **Slot ids are local; roles are not.** An edits document is keyed by slot id,
  and those ids are whatever the annotator called them - `brand.name` on the
  five shared `TemplateSite` pages, `bar.mark` or `index.text12` on the bespoke
  ones. A caller holding three strings cannot address that, so a text slot may
  declare `data-edit-copy="brandName|headline|tagline"` and `directionToEdits`
  maps a direction onto whatever ids that particular page uses. Three roles,
  because they are the three the model authors and the three that are
  unambiguous on every page. Only the five `TemplateSite` pages carry them so
  far; `/editable-catalog.json` publishes `copyRoles` per site and the results
  page reads it to decide whether a card's Preview can promise a rebrand.
- **The artifact previewed is the download, not the live page.** `/templates/
  <slug>/site/` mounts its patterns through React, which ignores a `data-*` write
  from outside - `applyPlan` deliberately does not re-mount anything, because
  re-mounting is `hydratePatterns()`'s job. The packaged `out/downloads/<slug>/`
  has no framework left in it, so the engine's attribute rewrites are exactly
  what a plain `hydratePatterns()` then reads. Previewing what is actually
  downloaded is also the difference between a preview and a mockup.
- **The bootstrap is repointed at a same-origin bundle, and must be.** The
  package imports `tabbied` from esm.sh, pinned, which is right for a stranger
  who unzipped it years later and wrong for this site drawing its own preview.
  `scripts/build-preview-runtime.mjs` bundles `hydratePatterns` plus the whole
  catalog (382 designs, 138 KB gzipped, cached across previews) into
  `public/studio/preview-runtime.js`, and the shell rewrites that one script
  tag. Serving `tabbied/dist` raw instead does not
  work: `register.js` does a bare `import 'css-doodle'` that no browser
  resolves. The step runs between the two `next build` passes, after the
  packager it reads from - **it is derived from the packaged HTML**, so a
  template added in the same commit cannot be missing a design it needs.
- **The preview document spells its resource paths out, and handles its own
  `#` links.** The injected `<base>` is correct and complete, and two things
  still go wrong in an `about:srcdoc` document without help. Chromium's
  preload scanner ignores the `<base>` and fetches every relative stylesheet
  and preloaded image against the *page's* URL first - a 404 at
  `/studio/results/styles/base.css`, then `ERR_ABORTED` once the parser
  catches up and fetches the right one; the preview drew fine and the console
  said otherwise. So `buildPreviewDocument` also rewrites `link`/`img`/
  `script` references to absolute paths under the package. And a `#work` link
  resolves against the `<base>` to the package's URL, which is never the
  document's own `about:srcdoc`, so the browser *navigates* the frame there -
  the raw page, rebrand gone, esm.sh bootstrap back; a sandbox does not stop
  a frame navigating itself. The injected bootstrap turns fragment links into
  the scroll the template meant. `e2e/studio-preview.spec.ts` pins both.
- **The iframe needs `allow-same-origin`, and that is not laziness.** With
  `allow-scripts` alone the document gets an opaque origin and the same-origin
  runtime import is blocked as cross-origin - the page renders with every
  pattern silently missing. What stays denied is what the packaged page
  actually contains: its `<form action="#">` and `<a href="#">` cannot navigate
  the top frame, submit, or open a popup. Model-authored strings reach the
  document as text nodes (`writeText` builds them with `createTextNode`
  precisely so there is no markup path), and everything else is first-party.
- **The three strings are the floor; a *site* is the whole page.** "Make this
  one" on a generated card is `POST /api/studio/sites`: every text slot on the
  chosen template rewritten for the business, against a strict JSON schema
  built from that template's spec (`worker/ai/siteSchema.ts`) - the same
  closed-vocabulary move as the slug enum, one level up, so an invented slot
  cannot survive and a forgotten one is a schema failure rather than a headline
  that silently stays the plant shop's. The answer is checked by zod and then by
  `planEdits`, which is pure and so runs in the Worker with no DOM; one repair
  retry; a second failure writes the three-string `directionToEdits` floor as
  revision 1 with `source: 'fallback'`, and the workspace says so. Because the
  document is keyed by slot id, **this reaches all 377 templates today** -
  `data-edit-copy` roles matter only for the cheap card-stage preview.
- **Sites are pinned and versioned.** `site` records `specVersion` and a
  SHA-256 of the packaged `index.html` it was authored against; `GET
  /api/studio/sites/:id` re-hashes the served package and reports
  `templateChanged`, so a re-packaged template is announced on the page rather
  than discovered as a missing headline. A manual save re-pins both, since
  the document it writes was just checked against the template as served,
  and the notice says "What no longer fits is listed below" only when the
  engine refused something, which is the list below it. `revision` is append-only (`n`,
  `edits`, `instruction`, `source`, `responseId`) - a conversational or manual
  edit writes n+1, which is what makes "go back" possible. The listing is
  session-scoped (`GET /api/studio/sites`, on the `(userId, updatedAt)` index)
  and the read is by capability id, the same split as generations: the
  no-listing rule is about anonymous *enumeration*, not a person's own rows.
- **The output budget scales with the page.** A 300-slot bespoke page is a long
  answer and reasoning is spent from the same cap first, so `outputBudget`
  grows with the slot count; the 6,000 default that fits three strings comes
  back `incomplete` with nothing on a full page.
- **`worker/test/sites.test.ts` runs a real session.** Sign up, read the
  verification link out of `dev_mail` (DEV=1 writes it to D1), follow it, keep
  the cookie - then make, list and read through the real routes against the
  packaged assets the binding serves. With no `AI_API_KEY` it exercises every
  row the tier writes via the fallback path, which is the point.

**The customizer, and what surrounds it.** `/studio/site/?id=` is where a
site is worked on. For its owner (the read says `mine`, decided by session)
a rail sits beside the canvas; a visitor by link gets the page alone. The
first release of the customizer changes two things, **colors and patterns**,
and says so: the rail's third tab, Content, reads that words and pictures are
not edited here yet. The Worker keeps the routes that would edit them
(`revise`, `images`, text slots on a saved revision) and the document keeps
whatever text Studio wrote, so putting them back is a UI change.

- **A site starts from a direction or from the gallery.** `POST
  /api/studio/sites` takes `{generationId, index}` as before, or `{slug,
  edits?, title?}`: a copy of the template whose first revision is the
  document sent (checked by the same `refuseDocument` as a revision) or empty,
  no model call and no daily cap (the burst limiter still applies), and
  `generationId` and `directionIndex` null. **A gallery site is made on its
  first Save, never on the visit.** `/studio/customize/` renders the
  customizer on an unsaved draft (`StudioSite` with `template`), and the Save
  that makes the site moves the address to `/studio/site/?id=` with
  `history.replaceState`, so the canvas is not reloaded; making it on the
  visit left one copy in the account per look at a template, phones
  included. `DELETE /api/studio/sites/:id` removes a site, its revisions and
  its R2 pictures, from the Custom sites list. Migration 0005 made those columns nullable by
  rebuilding `site` and `revision` **child first**: SQLite cannot alter a
  column's constraint and D1 cannot switch foreign keys off, and dropping a
  parent under enforced keys runs an implicit DELETE that would cascade every
  saved document away. `/studio/customize/?slug=` is the one door in: every
  gallery card and every template the homepage shows lead to it, and the
  license texts name it as where a template is got; it opens for anyone,
  signed in or not; only the
  first Save asks for an account (the save gate, see "Free downloads"). The
  account's "Customize another template" leads to `/templates`, since a site
  starts from a template and the slug is the choice being made.
- **The rail edits through the engine, live.** Choosing a palette plans the
  properties and the pattern-host rewrites and runs them against the iframe's
  document, then calls `window.__tabbied.rehydrate()` inside it, which the
  bundled runtime exports - it tears down the controllers it mounted and
  mounts from the attributes as they now are, because a rewritten `data-*` is
  not a re-render. "Shuffle patterns" draws a new design for every pattern field
  (`lib/studioPatterns.ts`: same density as the field has now, no design
  twice on a page, a fresh seed each) and applies it the same way; "Reset
  patterns" rebuilds the canvas from the package, since a swap removed the
  field's authored options and a partial plan cannot put them back. Saving is
  `POST /api/studio/sites/:id/revisions` with the whole document, validated
  by `planEdits` server-side with the catalog's slugs as `designs`; a swap to
  a design the catalog does not have is a 422, not a blank field.
- **A field is changed beside the page, never over it** (2026-10-17). On the
  Patterns tab a field's row scrolls the canvas to the top of that field
  (`scrollToField` in `StudioSite`, below whatever header the page pins,
  and back to it when a rebuild reloads the canvas), and its pencil does the
  same and puts the pattern library in the rail in place of the list
  (`DesignPicker`). It was a dialog over the page, which hid the field being
  changed and drew every design in its own colors; each tile is now drawn
  live in the colors the field wears (`fieldPalette`), over the page's
  ground. A pick applies at once and the library stays open, so designs can
  be tried in turn. 382 live tiles would be 382 css-doodles, so a tile draws
  only while it is near the list's scrolled view and lets go when it leaves,
  and the list scrolls in a window of its own in every layout.
- **Colors is a list of palettes, not a row of pickers.** The rail offers the
  template's own palette and then all 437 in `lib/paletteLibrary.ts`; the
  pickers are still there, behind the pencil on a row (`PaletteDialog`), which
  is what keeps a color nobody shipped reachable. A library palette carries
  3-7 colors and a template declares as many roles as its stylesheet reads,
  so `lib/studioPalettes.ts` fits one to the other, and leaves a role the
  template authored as `transparent` alone, because that is what lets a
  field read over a photograph.
- **The fit is by contrast, not by position.** Cycling the inks round the
  roles lost 37% of the text that read in a template's own colors (measured
  on every page, 277 templates by 44 palettes); the fit loses under 1%. The
  inks are ranked on both sides by contrast with their own ground and each
  role takes the library ink at its rank, the weakest sharing when the
  library is short; a role the template set within 1.3:1 of its ground (a
  panel, a band) is that ink diluted into the new ground to the same
  distance, so a pale band stays pale; and an ink the template set as text
  (4.5:1 or more, and its strongest ink whatever it was) is moved toward
  black or white until it reads at 7:1 or its own contrast, any other ink
  set at 3:1 keeping 3:1. 7, not 4.5, because pages draw muted copy as a
  mix or a partial opacity of a text ink. 29% of the fitted roles end up
  off the library color. Relighting every role to the lightness it had in
  the template was tried and dropped: it moved 58% of them and cut the
  remaining loss by about 15%.
- **`e2e/palette-fit.spec.ts` is the gate, and it is a ratchet.** It loads
  every template with JavaScript and transitions off, fits five stress
  palettes (Midnight Oil, Sorbet, Ember, Mono, Electric) and measures each
  run of text against the backgrounds it actually sits on; text whose color
  or background did not move is a literal in the stylesheet, which no
  palette reaches, and is not counted. What is still lost comes from how
  particular templates are built (a section filled with one accent under
  text in another, where the library has no second color to keep them
  apart), so `e2e/palette-fit.known.json` records each
  template's loss and a template may not get more than a point worse; one
  missing from it, a new template, may lose nothing. Tighten it with
  `UPDATE_PALETTE_FIT=1` after fixing a template. Transitions matter: a card
  that eases its background over 180ms is measured in the old palette
  otherwise, which once made a third of the losses look like the fit's.
- **The preview runtime carries the whole catalog.** It used to bundle the
  231 designs the packaged templates mount, which was right while a preview
  could only re-color a field; a shuffle can swap to any of the 382, and a
  design missing from the bundle hydrates to nothing with a console warning.
- **The download is rebuilt where the changes are.** The customizer's
  Download menu fetches the packaged `<slug>-html.zip`, applies the document
  to its `index.html` with the same engine the canvas was drawn with, rewrites
  the bootstrap's import list to the designs the page mounts now, ships any
  `/api/media` picture Studio made inside `images/`, and zips it again with
  fflate (`lib/studioDownload.ts`). The document cannot be applied to JSX,
  so the customized React project carries the *result* beside the
  template's untouched source, read off the HTML page before and after the
  engine ran: the root's changed custom properties as
  `src/customizations.css` (`!important`, so they beat the module's rule and
  a value set inline), and each changed pattern field's host attributes in
  `src/customizations.ts`, keyed by slot id. Every `tabbied/react` import is
  pointed at `src/customized.tsx`, a `TabbiedPattern` that finds its slot id
  with `closest('[data-edit-pattern]')` from a marker class on its own
  placeholder (in a layout effect, so before the first paint) and lays the
  saved attributes over its props through `patternConfigFromElement`. That
  reaches a slot on a wrapper `<div>`, on an `<Artwork>` and inside a
  `.map()` alike. Text and picture edits are not carried, and the README
  says so. `e2e/studio-site.spec.ts` unzips one.
- **A site's title is its own.** `PATCH /api/studio/sites/:id {title}`
  renames it; the rail's name field commits on blur or Enter, and nothing on
  the page reads the title, so no revision is written. The listing's
  swatches are the colors the site wears now - the latest revision's palette
  where one was saved - read in one query that qualifies its subquery's
  columns by hand (see the drizzle note above).
- **The 2026 designs for the new pages** (agent-outputs has none; the source
  was a Claude Design export). Sign-in, sign-up and the password pages share
  `AuthShell` and `AuthForm.module.css`: a 440px card on warm paper, under a
  white bar carrying the way back and the lockup, provider buttons above an
  "or" rule. The shell is a server component, and each thing that reads
  `?next=` - the back link, the form - sits in its own Suspense boundary.
  Reading it in the shell put the boundary at the top of the page and bailed
  the whole route out to client rendering, exporting HTML with no markup in
  it; nothing catches that, because the build succeeds and the pages are
  `noindex`. `/studio` leads with one button - "Generate websites", the three
  directions - and keeps "Make my website" and "Match from the library" as
  text actions under it; the photo dropzone uploads to `/api/uploads` with
  each file's note before the generate call, and a description typed before
  signing in survives the round trip in `sessionStorage`. On
  `/studio/results` Preview is still a real link to the full page, and a
  plain click opens `PreviewDialog` instead: the packaged download with the
  direction applied, in an iframe, built by the same `buildPreviewDocument`
  the preview route uses. The account pages sit under the shared masthead in
  its light tone (initials on the right, a menu with the account's pages and
  Sign out) and the admin pages under a sidebar shell whose
  "Export users" writes the directory as CSV in the browser. All of it is
  responsive down to 390px; the account and admin tables collapse to stacked
  rows, the admin rows labelling their cells once the header row is gone.
- **Pages.** `/account/{sites,uploads,usage,settings}` under one nav;
  `/verify-email` is where the confirmation link lands (`callbackURL` on
  sign-up), `/forgot-password` and `/reset-password` use better-auth 1.7's
  `requestPasswordReset`; `/s/?id=&n=` is a site at one revision, read-only.
  Every per-item page takes `?id=` - the export cannot enumerate ids.
- **Admin.** better-auth's `admin()` plugin supplies `role`, the ban fields
  and impersonation; its columns are transcribed into `schema.ts` and are
  migration 0004. `/api/admin/*` answers **404** to anyone without
  `role = 'admin'` - the pages hiding themselves is cosmetic. The first admin
  is either `ADMIN_EMAILS` (a comma-separated var or secret; the role is set
  on sign-up, or on the next sign-in for an account that already exists) or
  `npm run admin:grant -- you@example.com` (a D1 UPDATE; `--remote` for
  production), for every admin after the first too: the directory has no
  "Make admin" button any more, so the role only ever comes from outside the
  app, and taking it away is an UPDATE in D1 (and out of `ADMIN_EMAILS`).
  The caps page is read-only because the caps are constants.
- **`ADMIN_EMAILS` promotes in front of the endpoint, not in a session hook,
  and `/api/health` counts it.** Three things make this setting look broken
  when it is working, and all three are now answerable. It takes effect on the
  *next sign-in*, so a reload on a session minted before the setting existed
  does nothing. It has to be a **Secret**, not a plain-text variable: a Text
  variable added in the dashboard is replaced by this repo's own `vars` block
  on the next `wrangler deploy`, silently, while a Secret survives - so
  `/api/health` reports `adminEmails`, the count of configured addresses and
  never the addresses, and a zero there with the variable visibly set on the
  Worker is the whole diagnosis. And the promotion runs from a `hooks.before`
  middleware on `/sign-in/email` rather than from `databaseHooks.session
  .create.after`, because `signInEmail` reads the user row, creates the
  session, and only then calls `setSessionCookie` with the row it read
  *first*: with `cookieCache` on, a role written from the session hook lands
  in D1 and is missing from the very session that triggered it, so the nav
  drew no Admin link and `/admin` said "Not found" for five minutes after
  doing everything right. The session hook stays as the catch-all for paths
  that learn the address too late (a social callback, a verification link);
  one `grantConfiguredAdmin` statement serves both, so the rule has one
  implementation. `worker/test/admin.test.ts` pins the *session*, not just
  the row - the row passing is what let this ship.

`worker/test/*.test.ts` sign up real users and follow the verification link
out of `dev_mail`; run them **after** a build, not during one: `next build`
empties `out/` and the assets binding reads from there, which reads as a
random failure in `beforeAll`. Each test file pays its own setup (about 10s),
so a new test joins an existing file unless it needs a fresh database.

## The admin's hands on an account - impersonate, ban, remove, test users

The directory (`/admin/users`) shows an Account column (everyone is `free`
during the beta; `PLAN` in `worker/lib/users.ts` is the one place that says
so), then the person's saved templates and their signed-in downloads (the
14 October design; there is no quota since downloads went free). There is
no Status column: Unverified and Banned are badges by the name. Each row
ends in an ellipsis menu, `components/admin/UserActions.tsx`: Impersonate,
Ban or Unban, Remove. The same menu sits on a user's detail view and on
`/admin/test-users`. Four things worth not re-litigating:

- **Remove is ours; impersonate and ban are better-auth's.** better-auth's
  `remove-user` deletes the row and the sessions, and D1 cascades the rest,
  but R2 does not: the person's uploads (`up/<id>/`), their directions'
  images (`gen/<generation>/`) and their sites' pictures
  (`gen/site/<site>/`) would stay. `DELETE /api/admin/users/:id` runs
  `removeUsers`, which reads those owners, deletes the rows, then the bytes
  by prefix (`deletePrefix`, shared with a site's own delete). A new R2
  prefix owned by a person belongs in that list.
- **The menu greys out what the Worker refuses, and says why.** Not your
  own row; not another admin's Impersonate (better-auth refuses it) or
  Remove (ours refuses it: an `ADMIN_EMAILS` address would come straight
  back as an admin); not a banned account's Impersonate (its session cannot
  be created). The reasons are shown before the click, the refusals stay
  server-side.
- **Impersonating is a borrowed session, visible everywhere it can be.**
  `lib/impersonation.ts` swaps the cookie for one of the person's (an hour,
  `impersonatedBy` set) and lands on `/account/`; the admin tier then answers
  404 to it like to any member, so `AdminPage` shows "You are viewing as"
  with a way back instead of "Not found". Every page with a bar (SiteNav,
  the customizer's) renders `ImpersonationNotice`,
  a pill portaled to `<body>` and fixed, because the bars state their
  heights and the dark one's backdrop blur would become a fixed child's
  containing block. The account menus (SiteNav's) head themselves
  "Viewing as" and put "Stop
  impersonating" where "Log out" was: better-auth's sign-out ends the
  borrowed session and leaves the admin's own in a cookie nothing reads, so
  signing out there signed the admin out too. Stopping returns to the page
  the admin started from (per tab, in sessionStorage).
- **A test user is an address, not a flag.** `@tabbied.test` (`.test` is
  reserved and never resolves) is the whole definition, matched as a suffix
  so `tabbied.testing.com` is not one and "Remove all" cannot reach it.
  `POST /api/admin/test-users` makes one verified account per call, only on
  that domain: better-auth hashes with scrypt in plain JS here (no
  `node:crypto` without `nodejs_compat`), so a batch in one request would
  spend that CPU several times over; the page loops and reports progress.
  The password is shown once on the page, since only its hash is kept.
- **The email preview renders what is sent, not a copy of it.**
  `worker/lib/mail.ts` builds each message (`verificationEmail`,
  `resetPasswordEmail`) apart from sending it, and both the senders and
  `worker/lib/emailPreview.ts` call the builders, so `/admin/emails` shows
  the bytes a person receives. A new message in `mail.ts` needs an entry
  there or the page quietly stops describing the mail. A test copy goes
  only to the admin asking (there is no address field), behind a burst
  gate like every route that sends mail. Links carry `PREVIEW-ONLY` tokens
  that confirm and reset nothing. The lockup in designed mail is a
  hosted PNG (`public/email/tabbied-lockup.png`, captured from `Logo` by
  `scripts/capture-email-lockup.mjs`), because Gmail strips inline SVG and
  ignores web fonts. There is no admin page for the dev mailbox: `dev_mail`
  exists only in local development, where the `wrangler d1 execute` query in
  `.dev.vars.example` reads it, and the tests read it directly.

## Agent-facing docs - all generated, never hand-edited

Five build artifacts describe the catalog to tools that can't see the
patterns. They're gitignored and regenerated on every build, so edit the
generators, not the output:

- `packages/tabbied/catalog.json` - written by the package's
  `scripts/codegen.mjs` from the same `patterns/*.json` it compiles, exported
  as `tabbied/catalog.json`. Carries each design's description, its
  closed-vocabulary metadata (`tags`/`mood`/`density`/`goodFor` - see below),
  its `preview` image URL, palette, options, and SVG-export tier - but
  **not** the css-doodle `code`, which is what keeps it readable.
- `packages/tabbied/llms.txt` - the full agent reference, written by the
  package's `scripts/generate-llms.mjs` during its build (so a publish can't
  ship without it; it's in the tarball `files` along with the hand-written
  `AGENTS.md`).
- `public/llms.txt`, `public/llms-full.txt`, `public/catalog.json` - the
  site's copies, written by the root `scripts/generate-llms.mjs`, a thin
  wrapper over the package generator. One template, two consumers.

Codegen re-implements `supportsSvgExport()` because it runs before tsc and
has no compiled module to import. `test/catalog.test.mjs` pins it against the
real implementation - if you change the rule in `types.ts`, change it in
codegen too or that test fails.

**Catalog metadata is a closed vocabulary.** Every `patterns/*.json` carries
`tags` (visible motifs), `mood`, `density`, and `goodFor`, validated by
codegen against `packages/tabbied/scripts/catalog-vocabulary.mjs` - an
out-of-vocabulary value or a missing field fails the build. The values were
authored by *looking at each rendered preview* (not the description), so when
adding a design, look at it before tagging it; when adding a vocabulary term,
remember published catalogs query these exact strings. The metadata is
catalog-only: codegen strips it from the runtime bundle, and a test pins that.

**Every design ships a committed preview** at `public/previews/<slug>.webp`
(authored palette, default options, seed `preview1`, rendered @2x - at @1x
the finest stipples vanish). `check:previews` (prebuild/predev) fails on a
missing or orphaned file; regenerate with `npm run previews [slug]`. The
catalog points agents at these URLs, which is why they're committed rather
than rebuilt per deploy - a headless browser isn't available on the deploy
build, and stable URLs shouldn't re-render anyway.

The package also ships a `tabbied` bin (`src/cli.ts`): `render` (SVG/PNG,
`--frames` for deterministic PNG sequences) and `list`/`info` over the
catalog. It acquires a browser from whichever Playwright is installed -
never add a hard Playwright dependency to the package.

## The framework wrappers - React, Vue, Svelte

`tabbied/react`, `tabbied/vue` and `tabbied/svelte` are each a lifecycle over
the same controller: `createPattern` on mount, `update` on a changed prop,
`destroy` on unmount, and a server-rendered placeholder (the box, the ground
color, the `data-*` config) so a page does not shift when the pattern
mounts. Vue and Svelte share `src/shared/placeholder.ts`; React takes only
`sameConfig` from it. Pages: `/docs/react`, `/docs/vue`, `/docs/svelte`, each
of which repeats its README section. Four things worth not re-litigating:

- **The Vue component is a render function in plain TS and the Svelte entry
  is an action, so `tsc` builds both.** No `.vue` or `.svelte` file ships and
  no framework compiler runs in the package build. Svelte is not even a peer
  dependency: an action is a function returning `{ update, destroy }`, which
  Svelte 4 and 5 call alike. Vue is an optional peer, as React is.
- **A Svelte action never runs on the server**, which is why
  `tabbiedAttributes()` exists. It is the SvelteKit half: spread on the
  element the action is on, it is the placeholder React draws. Without it a
  server render ships an unsized, empty `<div>`.
- **The placeholder carries `position: relative; overflow: hidden`** under
  the measured fits, which React's does not. The controller sets those two
  on the host when it mounts; Svelte writes a spread `style` attribute whole
  on every change, which would take them away and let the oversized grid
  canvas spill out of its box. React's placeholder is left without them
  because the 377 packaged templates are derived from its markup.
- **The browser half is tested from the site, not from a framework app.**
  `app/package-test/WrappersProbe.tsx` calls the action the way Svelte does
  (attributes written whole, then `update`) and mounts the Vue component with
  `createApp`; `e2e/wrappers.spec.ts` drives both, and
  `packages/tabbied/test/wrappers.test.mjs` pins the server half, Vue's
  `renderToString` included. Vue is a root devDependency for that page only.
  A real SvelteKit 3 and Nuxt app built against the packed tarball agreed
  with both when this landed; there is no example project for either in
  `examples/` until the entries are published, since examples consume
  `tabbied` from npm.

## The web component - <tabbied-pattern>

`tabbied/element` (`src/element/index.ts`) is the fourth wrapper and the
catch-all: a custom element over the same controller, whose attributes are
`hydratePatterns()`'s names without `data-`, read by the same parser
(`src/core/attributes.ts`). Page: `/docs/web-component`. Four things worth
not re-litigating:

- **The box is the page's inline style, not a server render.** Until it is
  defined the element is an unknown inline tag, and its `style` applies, so
  `display: block`, a size and the ground color written there give the
  right box before any script and through any framework's SSR. Declarative
  Shadow DOM would add nothing: the pattern itself needs a browser.
- **A slug loads one file, from beside the module.** Codegen writes every
  design as `src/patterns/<slug>.ts` too (gitignored), compiled to
  `dist/patterns/<slug>.js`, a default export with no imports, so a CDN that
  serves files as published can serve it. The element finds the folder by
  string arithmetic on `import.meta.url`, never `new URL('...',
  import.meta.url)`: Vite, webpack and Turbopack treat that shape as a file
  to bundle, Turbopack even through a variable, and the site's build failed
  on it ("Can't resolve '../patterns/'").
- **A bundled app registers what it uses** (`definePatterns`, or the
  `pattern` property): a bundler cannot follow a slug in markup, and the
  dynamic import is marked ignored so none of them tries. A Vite and a
  webpack build against the tarball each shipped the one registered design.
- **`dist/element/tabbied-element.js` is a second build, by esbuild**
  (`scripts/bundle-element.mjs`, the last step of the package build), with
  css-doodle inside and the SVG converter split out. It must stay in
  `dist/element/` beside tsc's `index.js`, so `../patterns/` means the same
  folder from either. `e2e/element.spec.ts` serves `dist/` under a made-up
  CDN origin to prove exactly that layout, and `/package-test`'s
  `ElementProbe` is the bundled path.

**The editor's Copy code offers a snippet per setup, gated on the release.**
The Export menu's "Copy code" group (React component, Vue component,
Svelte action, Web component, HTML embed) is offered by
`lib/patternSnippets.ts` and written by `tabbied/snippets`
(`packages/tabbied/src/snippets/`), one builder per setup from the plate's
state. The same builders write `get_design`'s snippets on the MCP server and
the catalog's `usage` (codegen loads the source through esbuild, before tsc
has run), so the three cannot drift; `core` is the one setup the editor does
not offer.
Each snippet names the release that first shipped its entry point
(`since`), and the menu offers only those the package version in the repo
has reached: a snippet importing what npm does not have yet fails for
whoever pastes it. That needs no follow-up at release time, because the
release workflow bumps the version in the same merge that publishes. The
builders import nothing; their text is pinned in
`packages/tabbied/test/snippets.test.mjs`, and `npm run test:lib` checks
the menu's gating under Node's own TypeScript support; `e2e/svg-export.spec.ts` checks the menu
against `availableSnippets` at the checked-out version, so it holds on both
sides of a release. A group, not a submenu: a hover submenu beside the
popup is poor on touch and in the phone layout's narrow dropdown.

## The setup pages - one structure, live demos, measured examples

The six setup pages under `/docs` (React, Vue, Svelte, plain JavaScript, the
web component, plain HTML) follow one structure: the same thirteen sections
in the same order with the same labels, `SETUP_SECTIONS` in
`components/react-docs-page/sections.ts`, rendered through `SetupSection`
(`SetupGuide.tsx`), which titles each from that list. React used to have
seventeen sections of its own (palettes, options, seeds, ambient animation,
accessibility, vanilla JavaScript) and the others four to eight each, so a
reader who learned one page had to relearn the next. A page writes its
introduction, installation, updates, server rendering and API reference
itself; the rest is shared:

- **Sizing, Settings, Motion and accessibility** are `SizingGuide`,
  `SettingsGuide` and `MotionGuide`, prose that names each setting the way
  the page's setup spells it (`settingName`: `redrawInterval`,
  `redraw-interval`, `data-redraw-interval`).
- **The live demos** (`GuideDemos.tsx`: quick start, fit modes, palettes,
  a transparent ground, options, redraw and export, motion, accessibility)
  draw the same pattern on every page, since every setup draws the same
  pattern from the same settings, over the file that draws it in that
  page's setup, from `examples/guide.ts`. The transparent demo is `radius`
  over a photograph: a design that covers every cell with ink, as `wander`
  does, never shows its ground.
- **The worked examples** (`ExampleSections`): three groups of recipes,
  then "Sizing, case by case".

**Sizing, case by case** (`examples/sizing.ts`): 18 cases, each the box a
pattern gets for one combination (a width and a height, a ratio with both
set, a parent with no height, a min-height, a flex row, a fixed canvas ...),
with the code in every setup's spelling. Two families, because the box comes
from two places: the four with box props share `resolveBoxStyle()`, and the
element and the HTML div are plain blocks (full width, 0px tall until
something gives them a height), so a case can have a different answer in
each. Every result was measured in Chromium, never reasoned out: `fill`
taking the width is what makes "a height and a ratio" 800 by 300 and not 600
by 300. Each box is the design live, in the docs' first palette (Mint,
`homePalettes.ts`) on a transparent ground, outlined so its extent reads.

**Recipes** (`examples/recipes/<setup>.ts`): the same seven layout and eight
interaction recipes on every page, then the setup's own "in an app" ones.
Each has its result drawn live above its file (`RecipePreview`), from one
entry per recipe id in `examples/recipes/previews.ts`: a recipe of an id
draws the same thing in every setup, so one preview serves all six.

Every case and every recipe is a card of its own, its code inside it: with
the code between two diagrams and nothing around them, it read as belonging
to either.

**A sample that draws something gets a live result beside it.** The samples
a setup page writes itself (an update, the controller's methods, `onReady`,
`hydratePatterns`, a server render, a custom definition) sit in an `Example`
over a demo from `PageDemos.tsx`, with a button per line of the sample,
labelled as the sample writes the call; the page keeps the sample's values
(a palette, an interval) in constants that the code string and the demo both
read. An install command, an import list or a config file has nothing to
draw and stays a bare code block. The previews share `live.tsx` (a pattern
mounted as it nears the viewport, the buttons and rows) with the recipes.
Every preview frame sets its text color as a hex (`.preview`,
`.previewBody`): a pattern inherits it as `currentColor`, and the article's
`oklch()` reaches the SVG converter as a `lab()` it cannot read, so
`exportSvg()` threw inside the frame.

**The Concepts page has examples too, in every setup behind one switch**
(`examples/concepts.ts`, drawn by `ConceptExample` and `SetupTabs`), each
with its result drawn live above the switch (`ConceptPreview`, from
`CONCEPT_PREVIEWS`: one per concept, since every setup's file of a concept
draws the same thing, passed in by the server so the samples never ship as
data). One short file per section, written six times, and a row of setups
over it;
picking one switches every example on the page and is remembered in
localStorage, read after hydration (the export draws React), and the page is
scrolled by however much the examples above the switch grew, so the switch
stays under the pointer. They show what the concepts prose names and the
guide samples leave out (two designs and what is bundled, `density`,
`cellSize`, `coverRender`, a two-color palette, a kept seed and both exports,
pausing the timer), and the gates below hold them as they hold the guide.

The code is written as data, never in JSX, so one list feeds six pages, and
three gates keep it true, the Concepts page's examples included.
`lib/docsExamples.test.mjs` (in `npm run test:lib`) type-checks the React
code against the built package, compiles the Vue code with Vue's compiler,
parses the rest, checks the guide's palettes against `lib/paletteLibrary.ts`,
and holds every preview to the code of every recipe it stands for (designs,
seeds, colors, sizes), and every Concepts preview to all six of its files,
counting the patterns where a setup writes one tag each: it caught three
`controls` recipes whose pattern started at a frequency their slider did
not show. Svelte has no compiler in
the repo, so a change to its examples is compiled by hand with Svelte 5.
`e2e/docs-examples.spec.ts` renders every sizing case in the three setups
whose code is the whole page and asserts the box each draws, and runs every
HTML and web component recipe, guide sample and concept example as written,
with esm.sh and jsdelivr answered from `dist/`, pressing each control.
Change a package default and the spec names the cases whose documented box
moved. The sizing code is broken at 80 columns, Prettier's width, because it
is shown full width; a one-line tag of 120 characters scrolled off the
column.

## Grid snapping - invariant (full reference: docs/grid-snapping.md)

css-doodle lays its grid out as `repeat(n, 1fr)`, so a container that isn't
divisible by `n` puts every cell boundary on a sub-pixel and the browser draws
a hairline seam at each one. `fit: "grid"` therefore **oversizes its canvas**:
`applyGridSnap` sets it inline to `snapSpanToTracks(hostSpan, tracks)` (the
smallest multiple of the track count that still covers the box) and the host
clips the sub-cell overflow with `overflow: hidden`. Don't "simplify" that
back to `width: 100%`.

The cell is snapped to a whole multiple of `sizing.cellMultiple` (default 2),
not merely to a whole pixel: a design that subdivides its cell seams at
`cell / n` if the cell doesn't divide, however exact the outer track is. Only
`subdivide` (2), `fractal` (3) and `matryoshka` (4) - the three that mask the
cell with a 2, 3 or 4 grid of their own - declare their own.

The cell is also **squared** - `applyGridSnap` uses the larger of the two
snapped cells on both axes. Well over a hundred designs rotate a cell by a quarter
turn, which swaps an oblong's axes and leaves a strip uncovered (a 120×124
cell paints 124×120 rotated). Cobalt Works' coda seamed on exactly that.

The snap is an inline style on the `<css-doodle>` element, *not* a change to
`@size` in the generated source - the source feeds SVG export and the
definitions' `${width}`/`${height}` substitution, and neither should move
because a container happened to be 1441px wide. Two traps: a CSS class can't
set the box (`resolveBoxStyle` writes width/height inline on the wrapper, so a
class loses), and css-doodle caps grids at 64×64, so a box implying more
columns than that silently rescales the cell and puts the seams back.

`cover` scales its render box with a transform, so snapping alone does nothing
there - measured: 6 interior seams with integral tracks under a fractional
scale, 0 once `fitRenderToBox` quantized the scale so `cell × scale` is whole
(rounded up, translate rounded). Both halves are required; the render-box snap
only exists to give the quantizer a whole cell.

## What a design costs to generate - once, not per cell

css-doodle evaluates `--rule` once per cell and writes the result into a
block of its own, so a value that is the same in every cell is copied into
every cell: evolute's 240-point `@shape`, written twice, came to 3.4 MB of CSS
at the editor's densest plate; blossom and sparkle, on gallery page 1, 1.7 MB
each. `scripts/pattern-cost.mjs` measures every design the way the editor
draws it (418x646, 36px cells, through `createPattern`) and `npm run
check:pattern-cost` fails CI on any over 300 KB of CSS or 800 nodes. Three
things keep a design under it:

- **Compute a shared value once, on `:doodle`, and read it with `@var`.**
  `:doodle { --shape: @shape(...) }` in the design's `code.doodle`, then
  `clip-path: @var(--shape)` in the rule: the host holds the value and every
  cell inherits it. `@var`, never `var()`: the latter is substituted when the
  host computes `--rule`, before `:doodle` exists, and the design paints
  nothing (see below). Pixel-identical for evolute, blossom, sparkle, fractal,
  drypoint, charcoal, linocut, reedpen, crosslattice (inside its nested doodle)
  and sunsetrings, whose 50-ring stacks depend only on the row's and the
  cell's parity and are four `:doodle` values picked by `@match`. PNG export
  carries it: css-doodle copies the host's computed custom properties onto
  the exported `.host`.
- **A per-cell random mask is gradient layers, not a nested `@doodle`.**
  matryoshka and subdivide drew a random 4x4 and 2x2 `@doodle` per cell, and
  twice (`-webkit-mask` and `mask` each rolled their own, and only the second
  painted): 374 images to rasterize, a second to generate. `@m(4, linear-
  gradient(90deg, @p(...) 0 25%, ...))` is the same distribution with no
  image at all. It re-rolled their pictures (the previews were regenerated),
  and it needed the SVG exporter to paint a small `no-repeat` layer once
  rather than across the box (docs/svg-export.md).
- **A design whose cells are a count of things declares `sizing.maxCells`.**
  radiantswirl's rings, driftspiral's dots, turbulentsunburst's rays: every
  cell is a full-canvas layer placed by `@i`, and the density a grid is
  derived from knows nothing of that, so the editor's finest density drew 187
  rings where the design offers 12 to 28. The cap is the largest count the
  grid option offers; the eight such designs carry one.

## Batch 14 - 44 designs that know where they sit

Gallery orders 4000-4999. 300 were written, in twelve families of 25 (Loom,
Wagara, Illusion, Drift, Grove, Masonry, Atomic, Orbit, Pantry, Tessellate,
Press, Papercraft), each drawn from a subject rather than one primitive, and
44 were kept after looking at them (2026-10-08). The other 256 left the
definitions as well as the catalog, so regenerating cannot bring them back;
the history before that commit has them. Atomic and Pantry kept nothing.
They hold batches 11-13's promise (native SVG with no caveat) and add what
those never used: css-doodle's 2D noise (`@rn`, so neighboring cells get
neighboring values: Jet Stream's flow field, Aquarelle's washes, Anabranch's
braided channels) and the cell's place in the sheet (`@x`/`@X`, `@dx`/`@dy`,
the distance from the middle), which is how Regimental keeps a stripe's ink
along its diagonal and Vanishing Point and Globe center on the sheet.
`scripts/pattern-gen/pattern-defs-14/` holds one file per family, and the
catalog metadata lives in each definition, so `generate-batch14.mjs` never
writes a design without its tags. `check-batch14.mjs <letter>` renders one
family straight from its definitions (render gate, preview sheets, SVG parity,
cost, `FREQ=0.4` to see the slider thin it), which is what let twelve be
written side by side. Things the batch learned, all silent when wrong (some
from designs that were cut):

- **`z-index` takes an integer.** `@r(1, 9)` rolls a fraction and the
  declaration is dropped; `@ri(1, 9)`.
- **`@var(--x)` is written out as `var(--x)`**, so it paints but cannot be
  read inside `@calc` or `@match`. `$(x)` reads a per-cell `--x: @r(...)` (or
  `@rn`) back as a number when the CSS is generated, so one roll can drive
  several properties; `$deg(x)` adds the unit. `rotate(@calc(...) deg)` with a
  space is invalid, and so is a bare `0` as an `@match` result.
- **Compute a value once per cell and read it back.** Every `@calc` and `$()`
  is evaluated by css-doodle in JavaScript, cell by cell, so a polygon whose
  every vertex repeats the same sine sum took two seconds to reshuffle (a
  streamgraph, since cut). `--h: $(...)` once and `$(h)` at each vertex
  brought it, and a dozen others, from 400-2000 ms to 100-250 ms. css-doodle also caches a
  parsed expression by its text, and `@x` is pasted in as a number, so an
  expression over `@x` is parsed afresh in every cell; declare `--ix: @x`
  once and write the expression over `$(ix)`, and its text is the same in
  every cell and parses once. Two traps inside `$()`: a
  comparison like `(k == 0)` evaluates to 0 in a custom property, and four
  variable reads in a row that expand to the same text are taken for a loop
  and give 0. Read each variable once and decode picks arithmetically.
- **Noise is bell-shaped**: `@rn(0, 1)` lands in 0.27-0.73 nine times in ten.
  Draw from a wider range and clamp to reach the ends.
- **`@pd(@m(@X, @p(...)))` deals one pick per column**, which is how a stripe
  holds one ink down the sheet; a sheet-wide pick rolled once is the first
  draw, so two seeds can agree on it and a design whose only reseed change is
  that one value fails the render gate's "reseed changed nothing".
- **Wave Fans paints its top row outside the frequency gate**: the fans
  that would come from above the sheet are laid under the first row
  whatever the slider says, so a thinned sheet keeps a band along its top
  edge. Every other kept design sits inside the one gate (measured with the
  gate shut on a transparent ground).
- **A preview is drawn with a full frequency's gate fully open.** The
  package turns `@random(1)` into `@random(0.999)`, and with the preview's
  fixed seed the dropped cell was the same one in every design rolling the
  same number of values per cell: 11 of one family's 25 previews had a hole.
  `generate-previews.mjs` passes just under 1 instead: the gate rolls the
  same values, so only a design that dropped a cell draws differently, from
  that cell on. The editor still drops about one cell in a thousand.
- **The catalog grew by more than its count in the browser.** The gallery
  imports every design (`patterns.generated.js`: 63 KB gzipped before the
  batch, 89 KB after, and 276 KB with all 300), which it needs. Batch-14
  designs are heavier than the average because their outlines are long
  polygons on the host. The docs pages import a handful by name and still
  receive the shared chunk holding all of them, so they grew by the same
  amount; a per-design import (`tabbied/patterns/<slug>`) is the likely way to
  ship them only what they draw.
- The converter limits the families met and worked around are listed in
  docs/svg-export.md ("Batch 14's workarounds").

## Importing a pattern authored outside this repo

The September 2026 drop was 60 hand-authored designs from a standalone
css-doodle editor. 43 shipped as gallery orders 3000-3042; the 17 "river
study" files did not (see the follow-up issue). Adding a batch from outside
is mostly mechanical, and four things are not:

- **`var(--x)` in a rule body is fatal, and silently so.** Tabbied mounts a
  design with `use="var(--rule)"`, so the host computes `--rule` first and
  substitutes every `var()` inside it. A helper property the host does not
  define makes the whole declaration invalid at computed-value time, and the
  design paints *nothing* - no console error, no partial render, just the
  ground color. That is why the house rule says a rule-local custom property
  is read with css-doodle's `@var(--x)`, which resolves at generation time,
  before CSS sees it. Exactly 12 of the 43 arrived with `var(--x)` and all 12
  were blank; nothing else in the batch was. An editor that splices the rule
  in literally, as the source editor did, never hits this, so a design can
  look finished and still be un-mountable here.
  Two relatives of the same failure: `@var()` is not expanded inside the
  `@size` directive, and a `var(--colorN)` past the end of the palette is the
  same invalid value (`softbubbles` picked `--color5` with five colors).
- **The grid belongs to `fit: "grid"`, not to the design.** `buildSource`
  overrides the grid option with tracks derived from the host, so a design
  that treats cell count as "how many things to scatter" gets whatever number
  the container implies. Density comes from a `@random(${shapeFrequency})`
  gate, which is why every design here has one.
- **Metadata is authored from the render, not the prose.** The drop's own tags
  were largely out of vocabulary, and mapping them by hand from the
  descriptions put `stripes, gradients` on a basket weave. Render the previews
  first, look at them, then tag.
- **A nested `@doodle` canvas and a `@keyframes` animation are both paid
  for per cell, per card, and the gallery holds 24 cards.** Five of the 43
  arrived nesting a `@doodle` on a 10,000px (one on a 100,000px) canvas, the
  editor trick that rotates a huge tile so it covers any host; css-doodle
  renders a sized nested doodle as an SVG image, and on WebKit (Safari, and
  every browser on iOS) it rasterizes that to a PNG canvas of the declared
  size first, 400 MB at 10,000px and beyond any canvas limit at 100,000px.
  Seven arrived with keyframe animations, four of them authored
  `animation-play-state: paused`: an animated cell is a compositing layer
  whether it moves or not, so those four cost 131 layers per card for a
  still image, and page 14 asked for 317 layers (267 MB of textures at 1x,
  nine times that on a phone). That is what crashed the gallery's pages 13
  and 14 on iOS and slowed them on desktop. The tile only needs the rotated
  square to cover its own tile (`scale >= 1.42`, which all five have) and a
  side longer than any host, so 3,000px; and the package moves patterns by
  reseeding, not by keyframes, so the animations went. `node
  scripts/gallery-cost.mjs --page N` (or a list of slugs) measures a design
  the way the gallery pays for it: nodes across shadow roots, SVG image
  documents, compositing layers and their texture bytes. Run it over a new
  batch before it reaches a page; anything past a few layers a card wants a
  reason.
- **The SVG tier is measured, never assumed, and a throw is the easy half.**
  10 of the 43 threw, for constructs the converter has no primitive for
  (double and dashed borders, a border on a partially-rounded box, `matrix3d`,
  `color-mix()`, `repeating-conic-gradient`). Another 18 exported happily and
  disagreed with the canvas, from 1.3% of pixels up to all of them. Only
  `scripts/svg-parity-sweep.mjs` tells those apart, so run it over every new
  design and set `svgExport: false` on anything that throws or misses the
  threshold; both groups are tabulated in docs/svg-export.md.

## Reduced motion - invariant

A pattern moves three ways, and `prefers-reduced-motion` has to stop all of
them. The `redrawInterval` timer is the obvious one. The second is that
**all 382 designs declare a ~400ms `transition`** - the thing that makes a
redraw morph rather than cut - and it fires on any re-render, including ones
nobody asked for: `grid` and `cover` re-derive their cell grid on resize, so
turning a phone would otherwise animate every cell on the page. The third
arrived with the September drop: seven designs declare `@keyframes`
animations that run for as long as the element lives (a sunburst that turns,
bands that drift), four of them authored `animation-play-state: paused` and
three not.

`createPattern` mutes them by injecting `transition: none !important` and
`animation-play-state: paused !important` into the shadow root (the generated
cell styles live there; a light-DOM rule can't reach them). The same override
suppresses the first paint for two frames - under reduced motion it simply
never lifts. Paused, not `animation: none`: a paused animation holds its
first frame, which is the still the four already-paused designs show, while
`none` would also drop a `to` state.

Two things that look redundant and are not:

- **`muteRebuiltCells()` after an `element.update()` that rebuilt.**
  css-doodle regenerates the shadow root when the grid changes, which takes
  the injected `<style>` with it. Without the re-assert the mute holds at
  mount and is gone after the first resize-driven re-render - i.e. it fails in
  exactly the case it exists for. `e2e/package.spec.ts` covers this by
  resizing and asserting the cell transition-duration is still 0ms.

A rebuild is muted for two frames without reduced motion too, because it is
a first paint: every cell is new and would animate in from its unstyled
state. That is not a morph, and for a design whose cells are rotated,
sheet-sized rings it is not affordable either: Concentric Rings at the
editor's density 0.7 made 361 compositing layers (229 megapixels) for the
length of the ease, and Chromium, out of tile memory, painted the ground
color over the plate and the rail around it. A rebuild is told apart by a
node from before `update()` no longer being connected, since css-doodle
restyles in place when it can and replaces the shadow root's `innerHTML`
when it cannot.
- **The `change` listener on the media query.** The preference is observed,
  not read once: `syncRedrawTimer` only re-checks on a config change, so a
  toggle mid-session would otherwise leave a running timer ticking.

## SVG export - invariants (full reference: docs/svg-export.md)

The native SVG exporter (`packages/tabbied/src/core/svgExport.ts`) converts
rendered patterns to true vector SVG. Rules that must not regress:

- **Support tiers are metadata-driven.** `"svgExport": false` marks the 32
  designs SVG cannot represent: the original four smooth conic sweeps (coil,
  spectrum, pinwheel, wedge) plus 28 from the September drop, and the editor
  *disables* "Download SVG" for all of them. `"svgExportNote"` on a definition
  (9 designs) documents limitations - filter-based effects or ≤1px
  deviations. The option-level form still works but no design uses it: the
  Shadow toggle that was its only user was removed rather than left as an
  export trap. Everything else (341) is clean.
  See docs/svg-export.md for the complete lists and reasons.
- **The tier is measured, not read off the source.** Ten of the drop's
  designs throw; eighteen more export a plausible SVG that is not what the
  canvas shows, one of them differing on every pixel, and *nothing warns* -
  the converter is as confident about those as about a correct export. So a
  new design's tier comes from running `scripts/svg-parity-sweep.mjs` over it,
  never from judging its CSS.
- **Limited exports must warn before downloading**: a right-aligned amber
  `TriangleAlert` on the "Download SVG" item (desktop menu + mobile panel)
  and a Base UI **`Dialog`** (not `AlertDialog` - outside-click must
  dismiss) titled "About this SVG export" listing the active notes, with
  Cancel / Download SVG. No notes -> download directly, no dialog.
- **Fail loudly, never silently wrong**: unsupported CSS throws
  `SvgExportUnsupportedError`. New patterns must either stay inside the
  supported CSS subset, extend the converter, or set `svgExport: false`
  (+ note). Batches 11-14 are authored to be clean throughout and share
  their lints (`scripts/pattern-gen/pattern-lints.mjs`) and their two gates
  (`svg-sweep.mjs`, `render-sweep.mjs`). Batch 14's is the only generator
  left; it owns a *bounded* range of gallery orders and deletes anything in
  range it no longer defines. Every design before it is authored in its JSON
  (docs/svg-export.md says why the older generators were retired).
  Verify with `node scripts/svg-parity-sweep.mjs <slug>` and keep
  `e2e/svg-export.spec.ts`'s representative list + thresholds in sync.
- **Bundle contract**: the converter (~12 KB gz minified) is lazy-loaded by
  `exportSvg()`; `core/index.ts` re-exports only its *types*
  (`supportsSvgExport` lives in `types.ts`); `dist/core/svgExport.js` must
  keep zero runtime imports (tests inject it into pages).
- **Parity testing** compares against live element screenshots (css-doodle's
  own foreignObject export is unfaithful for conic masks) with an
  anti-aliasing-tolerant diff.


## The pattern editor's background image

`/patterns/<slug>` can put a picture behind the pattern instead of a color:
a third chip beside the ground swatch and the transparent toggle. Three things
follow from how the ground is actually painted:

- **Choosing a picture makes the ground transparent**, because every design
  paints `--color0` on its own container inside the doodle, so nothing behind
  the host shows unless color 0 is `#rrggbb00`. The picture is drawn on the
  stage frame around the host, cover-fitted. Removing it puts the color back
  only if there was one (a ground that was already transparent stays so), and
  a palette chip applied while a picture is set keeps the ground transparent
  rather than covering the picture.
- **The picture is local and stays local.** It is an object URL: not in the
  query string, not in a saved palette, not in the shared link, and "Copy
  shareable link" says so in its toast. Nothing about it reaches the
  `tabbied` package.
- **Both exports carry it.** PNG asks css-doodle for `detail` rather than
  `download`, gets the pattern alone with its transparent ground, and draws
  it over the picture on a canvas at the export's size. SVG embeds the
  picture as a data URL in an `<image>` that is the root's first child, cover
  fitted to the viewBox, so the converter's own primitives paint over it
  exactly as the pattern paints over the stage.
