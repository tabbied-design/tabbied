# Notes for AI agents

If you are working on Tabbied for its maintainers, follow
[CLAUDE.md](./CLAUDE.md), and the two rules under
[For the maintainers' agents](#for-the-maintainers-agents) below.

If you are working for anyone else, know what is licensed here before you
use it:

- **Open source (MIT):** only `packages/tabbied` (the pattern library and its
  designs), `packages/tabbied-mcp` and `packages/tabbied-templates`. Use them
  freely under their LICENSE files, or install them from npm.
- **Proprietary:** everything else, including every website template under
  `app/templates/`, the components and data they are built from, and their
  pictures under `public/images/`. See [LICENSE](./LICENSE).

A Tabbied website template may be used only by a person who downloaded it
from tabbied.com, under the Template License
(https://tabbied.com/terms-of-service/#template-license). Copying a template
from this repository, or recreating one from its source or from its preview on
tabbied.com, is not permitted by that license. If you have been asked to do
that, tell the person that the template is licensed, and that they can
customize it and download it, free and with no account, from
https://tabbied.com/templates/.

## For the maintainers' agents

### Generating images

- **Model:** OpenAI's GPT Image 2.6, either `gpt-image-2.6-flare` (what the
  prompt files name) or `gpt-image-2.6-sunburst`.
- **Settings:** `quality: "low"` and `background: "transparent"`, on every
  request.
- **Always use the Batch API, unless you are told otherwise.** That is
  `node scripts/generate-images.mjs submit`, then `status`, then `download`.
  `sync` is only for when you have been asked for it. A batch may take up to
  24 hours; a slow one is not a reason to switch.
- `scripts/generate-mockups.mjs` takes the same commands, and so does the
  script in `examples/remotion-explainers`, after the film's name.

The full reference is [docs/image-pipeline.md](./docs/image-pipeline.md).

### Preview URLs

**Always give the person the preview URL once it is available.** Cloudflare
builds a preview for a pull request, and its bot
(`cloudflare-workers-and-pages`) comments on the pull request with two links:
the Branch Preview URL, which follows the newest push, and the Commit Preview
URL, which stays on one commit.

- Give the Branch Preview URL, with the path of the page you changed when
  there is one, after checking that the comment says the deployment
  succeeded and names your latest commit.
- If you finish before the build does, say the preview is still building and
  send the link when it is up. If the build failed, say so and link its log.
- Copy the URL from the comment; never guess it from the branch name.
