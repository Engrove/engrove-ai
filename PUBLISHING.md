# Publishing a note

The GitHub repository `Engrove/engrove-ai` is public. Branches, commits, pull requests and workflow logs are visible before review. Only use material already approved for public release. Never put secrets, private inputs or unpublished source material in the repository or a task prompt.

## Reusable scheduled prompt

> Before any push, ensure every word, file, citation and all metadata are cleared for public release. Branches and pull requests are public immediately. Work only through GitHub in Engrove/engrove-ai. Read AGENTS.md and PUBLISHING.md. Use the latest main branch, public repository files and owner-approved public material provided for this run. Check open pull requests and existing notes first. If there is no new, supported finding, report that and stop.
>
> Prepare one concise English note in `notes/<slug>.json` following the existing schema. State what was tested, the evidence and its limits. Include only verified public references. Do not invent results or links. Use a new branch and open a pull request against main. Describe what changed and which checks actually ran. Report the PR URL and check status. Leave merging to the owner after review. Never merge automatically or change deployment settings.
>
> For previously merged work, inspect the Verify site run on the relevant main commit. Report publication only if the production step passed for that exact SHA. Report pending, failed or superseded runs as such. If GitHub access or an essential input is missing, state the gap and stop.

## Review and release

Use a lowercase hyphenated slug matching the filename. A note has `slug`, `title`, `summary`, `date` (YYYY-MM-DD), `category`, `sections` (each with `heading` and an array of `paragraphs`) and `references` (each with `label` and `url`).

Review the diff, sources and checks before approving and merging. Cloudflare Pages builds `main` via its GitHub integration using `node build.mjs` and publishes `dist`. No browser or Cloudflare token is needed for routine contributions.

With Node 22, run `node verify.mjs <full-main-commit-sha> [slug]` to check the live release at https://ai.engroveaudio.com. The verifier retries up to 12 times. It checks the named note or all indexed notes by default. CI also runs `node verify.mjs --local "$GITHUB_SHA"` against every generated note before checking production.
