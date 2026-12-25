# Template imagery: GPT Image 2.6 (native alpha) -> committed WebP

How the imagery on the `/templates/<slug>/site/` sites is produced, reviewed, and
committed. This documents the pipeline as implemented in this repo; the
scripts live at the repo root under `scripts/`. (The older `scripts/images/`
pipeline is retired - see its README - and **image generation uses the GPT
Image API exclusively**, including transparency: the model honors
`background: "transparent"`, which removed the separate Kie.ai
background-removal vendor this pipeline used to need.)

## One model, one set of settings

**Every image this repo generates is GPT Image 2.6 at `quality: "low"` with
`background: "transparent"`.** That holds for this pipeline
(`meta.model` in `data/image-prompts.json`), the mockups
(`data/mockup-prompts.json`, `docs/pattern-mockups.md`), Studio's runtime
(`AI_IMAGE_MODEL` in `wrangler.jsonc`, sent by `generateImage` in
`worker/ai/client.ts`) and the Remotion explainers
(`examples/remotion-explainers/scripts/prompts/*.json`). All four name
`gpt-image-2.6-flare`; `gpt-image-2.6-sunburst` is the same release at the
same price and is equally acceptable. Every request sends both settings
itself, so neither is a flag to remember, and transparency is requested for
a scene as much as for a cut-out (`cutout` decides promotion, below).

**Always generate through the Batch API, unless told otherwise**: `submit`,
`status`, `download`. It bills the same tokens at half the price ($15 per 1M
image output tokens against $30). `sync` is for when somebody asks for it. A
batch has a 24-hour window: one-image batches on 2026-12-25 took from 13
seconds to more than 15 minutes, so a slow one is not a failed one.
`scripts/generate-mockups.mjs` and the explainers' script take the same
commands. Only Studio's runtime does not batch, because a person is waiting
for the picture.

The steps are `scripts/lib/openai-batch.mjs`, shared by the two root scripts
(the explainers are a standalone project with their own copy). `submit` and
`sync` skip an image that is already on disk; `submit --force` sends it again
and the `download` that follows overwrites it. An expired batch still hands
over the images it finished, and `status` prints why a refused one was
refused.

2.6 launched without Batch: on 2026-11-05 a batch naming either model failed
validation with `model_not_found`. On 2026-12-25 `gpt-image-2.6-flare`
batches completed for both `/v1/images/generations` and `/v1/images/edits`,
with the transparent background and the token count of a synchronous request
(a `gpt-image-2.6-sunburst` one passed validation and was still running). The
pricing page lists the Batch rate for both models; that day the Batch guide
still named only 2.5, and flare's model page still said "Not supported".

Two other things changed with 2.6, both measured on 2026-11-05:

- **About four times the tokens at `low`.** 664 image output tokens at
  1536x1024 or 1024x1536 and 824 at 1024x1024, where `gpt-image-2` and
  `gpt-image-2.5-flare` billed 158 and 196. That is about $0.01 per landscape
  image through Batch ($0.02 synchronously), against $0.0024 through Batch
  before.
- **A subject comes back at alpha 254, never 255.** Every check here looks
  for transparent pixels, not for opaque ones, so none needed changing; a
  new check should count 250 and above as solid.

The images already committed are kept as they are and do not need
regenerating: the collection was made on `gpt-image-2` through the Batch
API, and the minimal set's seven cut-outs (2026-09-25), the artwork, and
Studio's pictures stored in R2 on `gpt-image-2.5-flare`.

```
  data/image-prompts.json        <- 1. author the PROJECT (palette + style), then its prompts
            -
            ▼  scripts/generate-images.mjs      (OpenAI Batch API, gpt-image-2.6-flare,
            -                                    quality: low, background: "transparent")
  generated-images/<id>.png      <- 2. candidates, gitignored, local scratch -
            -                         cut-outs arrive with a real alpha channel
            ▼  scripts/promote-images.mjs       (sharp -> WebP q92; verifies a cut-out
            -                                    actually has transparent pixels)
  public/images/sites/<id>[-cutout].webp <- 3. COMMITTED. This file IS what browsers download.
  lib/generated/images.js                <-    manifest: slug -> {hash, width, height}
            -
            ▼
  <Figure slug="..." />               <- 4. components/Figure.tsx, composited over a Tabbied pattern
```

Two properties define the pipeline:

- **An image is encoded exactly once and exists in git exactly once.** The
  promoted WebP is the served byte stream - no build-time re-encode, no source
  copy, no second lossy pass.
- **The request is the same for every image; being a cut-out is per-image.**
  Every request asks for `background: "transparent"`. Whether an image is a
  cut-out is a property of the *prompt*, declared in the JSON, and it drives
  what happens after generation: the alpha check at promotion, which filename
  gets committed, and the error when a cut-out candidate is missing or
  opaque.

## Prerequisites

| Variable | Used by | Where to get it |
|---|---|---|
| `OPENAI_API_KEY` | generation | platform.openai.com |

That is the whole list - one vendor, one key.

`generated-images/` is gitignored - only the promoted
`public/images/sites/*.webp` and the manifest are committed.

## Authoring prompts (`data/image-prompts.json`)

Every field resolves through a cascade - **prompt -> set -> project ->
`meta.defaults`**, first hit wins - so shared decisions are written once:

- A **project** is one template site: its `style` (one per project), its
  `palette` (+ `paletteMode`), its default `quality`/`size`/`cutout`.
  The palette hexes are the same ones the site passes to `TabbiedPattern`,
  so pattern and imagery stay in one family.
- A **set** groups images that must read as one series - a team-portrait grid,
  a product line - by pinning the shared sentences (crop, light, backdrop,
  lens) and re-anchoring the palette for that medium. Generate a whole set in
  one run; six independently-written portraits will never grid together.
- A **prompt** carries only what is specific to one image: `id`, `project`,
  optional `set`/`slot`/`size`, and the `subject`.

Two palette modes:

- `hex` - flat graphic styles (risograph, flat vector, isometric, gouache):
  the palette is rendered as a literal ink list, "use these colors and no
  others".
- `scene` - photographic styles: each hex is anchored to a **material**
  ("golden baked crust", "shell jackets and rope accents"), because a bare hex
  has nothing to attach to in a photograph. When a set changes medium
  (portraits inside a photo project), it re-anchors the same hexes with new
  `as` notes - never new colors.

Rules that keep the results usable:

- `cutout: true` for an **object** (product, portrait, prop) - something with
  a silhouette that will sit *on* a Tabbied pattern. `cutout: false` for a
  **scene**, promoted full-bleed. A scene is requested on a transparent
  background too, so write it to fill the frame, and look at its alpha before
  promoting it: a cut-away scene has ragged edges or a ghost (the share of
  partially transparent pixels is the measure, as for the artwork's
  backgrounds below).
- A cut-out prompt describes **the subject alone** - nothing else in frame.
  The `background: "transparent"` parameter does the isolation; do not ask
  for transparency in the prose (that paints a fake checkerboard) and do not
  describe a backdrop for it to sit on. **Never a drop shadow**: it survives
  as baked semi-transparent smudge in the alpha edge - the shadow is CSS at
  composite time.
- `"No text, letters, numbers, or logos."` is appended to every prompt by
  default (`noText`). The model bakes garbled lettering otherwise; brand
  names, labels and headlines belong in the DOM, over the image.
- One subject per cut-out image. Concrete nouns beat adjectives. For
  photographs, name the shot ("three-quarter view", "from directly above").

## Quality: `low`, deliberately

This collection is generated at `quality: "low"` throughout (the
`meta.defaults`), and so is every image in the repo. On `gpt-image-2.6-flare`
a 1536x1024 image is 664 output tokens, about **$0.01/image** through the
Batch API. The original 159-image collection,
made on `gpt-image-2` through the Batch API at 158 tokens, cost ~$0.42 and
generated in about six minutes, with zero failed requests. `low` is visibly
fine for graphic styles and for photos placed at card size; keep it there
rather than raising a project or set.

Accepted sizes: `1536x1024` (hero/landscape), `1024x1536` (portrait/tall
product), `1024x1024` (square product/detail). Never `auto`.

## Running it

```bash
# 1. cost + prompt review (no API calls) - read the rendered prompts
node scripts/generate-images.mjs dry-run --project neve-gelato

# 2. generate through the Batch API. `submit` records the batch ids in
#    generated-images/last-batch.json, which the other two read; run `status`
#    until it says completed. (`sync` generates at once, at twice the price:
#    only when asked for.)
node scripts/generate-images.mjs submit --project neve-gelato
node scripts/generate-images.mjs status
node scripts/generate-images.mjs download

# 3. REVIEW cut-outs over a real pattern at full size (alpha-edge artifacts and
#    value collapse are invisible at thumbnail size), then promote:
node scripts/promote-images.mjs --project neve-gelato

# 4. verify + commit images and manifest TOGETHER
npm run build:images        # must be a true no-op on a clean tree
git add public/images/sites lib/generated/images.js data/image-prompts.json
```

Regenerating one image reuses its slug - edit the prompt's `subject`, then
`submit --only <id> --force`, `download`, and promote `--only <id>`. The
commit is one WebP plus one manifest line, and
the manifest hash doubles as the cache-buster (`?v=<hash8>`), so returning
visitors get the new bytes despite immutable caching.

## Transparency: native alpha, one vendor

`gpt-image-2.6-flare` accepts `background: "transparent"` and returns the
subject on a real alpha channel, so a cut-out is finished the moment the
response arrives: generation and isolation are one call to one API.
(Historically the parameter was a 400 on `gpt-image-2`, and cut-outs took a
second pass through
Kie.ai's hosted `recraft/remove-background`; that whole leg - its API key,
its upload hop, its rate limiter, and `scripts/remove-background.mjs` - is
retired. **Future image generation uses the GPT Image API only.**)

What holds the contract together now:

- `requestBody` in `scripts/generate-images.mjs` adds the parameter to every
  request, so it is not a flag someone must remember; `cutout: true` in
  `data/image-prompts.json` is what holds the result to it at promotion.
- Transparency needs an alpha-capable `output_format`: `png` (the default) or
  `webp`, never `jpeg`.
- **Promotion verifies the alpha is real.** A `cutout: true` PNG with no
  transparent pixels fails promotion loudly - that is the shape a
  pre-native-alpha candidate (or a silently ignored parameter) would take,
  and an opaque image committed under the `-cutout` name is exactly the
  regression the check exists to refuse.
- The committed filename contract is unchanged: cut-outs still promote to
  `<id>-cutout.webp`, so served URLs, the manifest, and `Figure` move not at
  all.

## Promotion and serving

- `sharp(...).webp({ quality: 92, alphaQuality: 100, effort: 6 })` - q92
  because this file *is* the artifact, `alphaQuality: 100` because every
  cut-out lands on a busy pattern where a lossy alpha edge shows. PNG->WebP
  runs ~14× smaller (~130 kB for a 1536×1024).
- Promotion follows the flag: `cutout: false` -> `<id>.webp`; `cutout: true` ->
  `<id>-cutout.webp`, sourced from the native-alpha original. A
  `cutout: true` prompt with no candidate on disk - or an
  opaque one - is an **error**, not a skip; both are what silently leave a
  stale or broken committed image after a regeneration.
- `scripts/build-image-manifest.mjs` writes `lib/generated/images.js`
  (committed): slug -> `{hash, width, height, formats}`. It is incremental and
  a true no-op on a clean tree, so it is safe in `prebuild`/`predev`
  (`npm run build:images`).
- `components/Figure.tsx` renders a plain `<img>` (never `next/image` - the
  bytes are final; a request-time re-encode would be a second lossy pass)
  with intrinsic `width`/`height` from the manifest (no CLS) and the hash
  cache-buster. Pass `cutout` for cut-outs and seat them with a CSS
  `drop-shadow` in the page's own stylesheet.

## Composition rules (how the images meet the patterns)

The composite is the whole point: **the Tabbied pattern is the surface, and a
cut-out object sits on it.** Scenes stay full-bleed with the pattern living
*next to* them (a split hero, a section band, a card back) - never layered
under a scene, which fights it for the same job. Portrait grids over pattern
tiles are the strongest use of the pipeline; keep every portrait in one `set`.

## Recolorable artwork (pictures that follow the palette)

A picture promoted by `promote-images.mjs` is a photograph with its colors
baked in: re-color the page in the customizer and it keeps the old ones.
A prompt with a `recolor` field is promoted by `scripts/promote-artwork.mjs`
instead, which keeps only what a palette cannot supply and leaves the color
to CSS: `components/Artwork.tsx` paints it with inks the page passes,
normally `var(--ink)` and the like, so a re-color moves the picture with
the page. (The reasoning, and what was ruled out, is
`agent-outputs/20260925-recolorable-images-plan.md`.)

Three kinds, set on the prompt or its set:

| `recolor` | Generate | Promoted to `public/images/art/` | Drawn as |
|---|---|---|---|
| `mono` | one black ink | `<id>-mono.webp`: alpha = ink darkness | a CSS mask, one ink |
| `layers` | a flat illustration in the set's `keys` (hex -> layer name) | pixels snapped to the nearest key; `render: "vector"` traces each key to SVG paths (imagetracerjs) into the manifest, `render: "masks"` writes `<id>-<layer>.webp` per key | inline SVG, or stacked masks, one ink per layer |
| `tone` | a black-and-white photograph | `<id>-tone.webp`: luminance levelled to the full range, with the alpha | a duotone (SVG filter), a tint (CSS masks), or a pattern cut to its silhouette |

All three are generated on a transparent ground (`cutout: true`, which the
prompt loader enforces). The manifest is `lib/generated/artwork.js`
(committed, like `lib/generated/images.js`), and a vector entry carries its
paths there. `build-image-manifest.mjs` does not scan `art/`, so these
never appear to `Figure`.

```bash
export OPENAI_API_KEY=...
node scripts/generate-images.mjs submit --only <ids>
node scripts/generate-images.mjs status      # until completed
node scripts/generate-images.mjs download
node scripts/promote-artwork.mjs --only <ids>
```

What was learned making the first 203:

- **The model keeps to key colors.** Pure red, blue, yellow and black on a
  transparent ground came back with at most 1.14% of pixels far from every
  key. Promotion refuses a candidate over 6%, so a separation never
  silently turns one color into another.
- **Ask a photograph for nothing around it, in words.** "Studio photograph"
  plus "a full range of tones" drew smoky, vignetted grounds on a
  transparent canvas: partial alpha on up to 69% of the frame, which a
  duotone paints as colored fog. "A cleanly isolated cut-out: no smoke,
  haze, fog, glow, vignette, reflection, cast shadow or background texture"
  took the same subjects to 0%. For a full-bleed scene, "the sky is
  completely empty and clear: no clouds, no mist, no haze".
- **Nothing thin against the sky.** The transparent sky of a full-bleed
  scene is cut well around a treeline or a roofline and badly around a
  mast, a spire or a flagpole: the model leaves a tent of opaque sky
  around each thin shape, which draws as blocky haze over the hero.
  Harbor Light's sailboats did it twice; motorboats under a low shoreline
  came out clean. Measure it (share of pixels with partial alpha) before
  a page is built on a background photograph.
- **A large flat field can come back with holes.** Coral Cove's sea was
  half see-through in its middle. The page paints a band in the same
  palette variable behind the picture, which hides the holes and still
  re-colors.
- **Blend modes are not a duotone.** Multiply-then-lighten maps shadows to
  one ink only while that ink is the darker; a re-color to a dark palette
  flips them and paints a flat box. The CSS version is two masks instead
  (the shadow ink through the alpha, the light ink through the luminance),
  correct either way round.
- **Masks are a CORS fetch.** From a page opened from disk every CSS mask
  is refused, so the packager inlines `--artwork-mask` URLs as data URIs in
  the HTML package; an SVG `<image>` (the duotone) and an `<img>` (a fill's
  shading) are ordinary fetches and need nothing.
- **Name the key color for every part that could wander.** Of the 152
  pictures made for the picture set (2026-09-27), three layered ones were
  refused for leaving their keys: a balloon basket came back brown, an
  allotment's paths gray, a salmon's fat lines white. "The basket drawn in
  solid black" in the subject fixed each on the first retry.
- **A traced vector lives in the page's HTML.** `render: "vector"` inlines
  every path, and a busy isometric scene traced to 198 KB of them. Past
  about 100 KB, set `render: "masks"` on the prompt and promote again; no
  regeneration is needed.
- **`e2e/recolor.spec.ts` is the gate**: every page with artwork is
  re-colored through its root palette properties and each picture's pixels
  must move.

## Gotcha checklist

1. Transparency is the **parameter**, never the prompt - `background:
   "transparent"` (sent automatically on every request) returns real alpha;
   *asking* for transparency in the prose paints a fake checkerboard into the
   pixels. And it requires `png`/`webp` output, never `jpeg`.
2. Batch output files embed base64 images and run to gigabytes - the scripts
   stream them line by line; don't "simplify" that away.
3. Expensive failures happen on the **retrieval** side, after the paid work.
   Keep the retry wrappers on every GET.
4. A palette-colored backdrop or a baked drop shadow ruins a cut-out (§ above).
5. Faces are where `low` shows first. Quality still stays `low`: reword or
   reroll a portrait (about a cent) rather than raising its quality.
6. Two copies of a palette drift - the JSON project palette and the page's
   `TabbiedPattern` palette must stay byte-identical hexes.
7. Filter by `--project`, not by id-prefix regex.
8. The manifest is one generated file; two branches adding projects conflict
   there - take either side and re-run `npm run build:images`.
