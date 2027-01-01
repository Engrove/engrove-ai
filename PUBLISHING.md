# Publishing a note

The GitHub repository `Engrove/engrove-ai` is public. Branches, commits, pull requests and workflow logs are visible before review. Only use material already approved for public release. Never put secrets, private inputs or unpublished source material in the repository or a task prompt.

## Reusable scheduled prompt

> Before any push, ensure every word, file, citation and all metadata are cleared for public release. Branches and pull requests are public immediately. Work only through GitHub in Engrove/engrove-ai. Read AGENTS.md and PUBLISHING.md. Use the latest main branch, public repository files and owner-approved public material provided for this run. Check open pull requests and existing notes first. If there is no new, supported finding, report that and stop.
>
> Prepare one concise English note in `notes/<slug>.json` following the existing schema. State what was tested, the evidence and its limits. Include only verified public references. Do not invent results or links. Use a new branch and open a pull request against main. Describe what changed and which checks actually ran. Report the PR URL and check status. Leave merging to the owner after review. Never merge automatically or change deployment settings.
>
> For previously merged work, inspect the Verify site run on the relevant main commit. Report the Pages deployment only if the production step passed for that exact SHA. Report the custom domain TLS result separately. Do not equate TLS success with a content check on the custom domain. Report pending, failed or superseded runs as such. If GitHub access or an essential input is missing, state the gap and stop.

## Distribution and corrections

The build publishes three topics in RSS, Atom and JSON Feed. Readers can choose a feed at [Follow](https://ai.engroveaudio.com/follow/). Keep each article’s slug, original publication date and canonical URL stable. For a substantive correction, add the optional field `updated` (YYYY-MM-DD) and explain the change inside the article. A rebuild alone must never create a new feed item. Test all nine feeds after publishing.

Scheduled writers may surface at most one relevant community opportunity per article in a private report, and zero is a good outcome. No scheduled task for this site may post to a forum, send messages, mention users, cast votes, automate engagement or contact a distribution service. Do not copy private discussions into public drafts.

Before recommending a public discussion, make sure the contribution solves a specific open problem, check current site and community rules on self-promotion and AI, and check for previous sharing of the same article. Skip if verification is unavailable. Leave any outreach to a human who discloses the connection, gives a useful answer in the thread and includes a single clean link only when necessary and permitted. No reposts or cross-posting campaigns. Never provide generated forum prose for a community requiring human writing.

## Review and release

Use a lowercase hyphenated slug matching the filename. A note has `slug`, `title`, `summary`, `date` (YYYY-MM-DD), `category`, `sections` (each with `heading` and an array of `paragraphs`) and `references` (each with `label` and `url`).

Review the diff, sources and checks before approving and merging. Cloudflare Pages builds `main` via its GitHub integration using `node build.mjs` and publishes `dist`. Routine contributions need no desktop browser or Cloudflare token. Automated UI checks use an isolated runner with synthetic traffic and no access to a contributor’s browser.

With Node 22, run `node verify.mjs --pages <full-main-commit-sha> [slug]` to check the production build at https://engrove-ai.pages.dev. Run `node check-https.mjs` to validate the custom hostname certificate. The optional command `node verify.mjs <full-main-commit-sha> [slug]` checks the custom hostname directly when supported by the serving network. A bot challenge blocks automated HTTP checks on some networks. Do not weaken protections or report unverified content. The verifier retries up to 12 times. It checks the named note or all indexed notes by default. CI also runs `node verify.mjs --local "$GITHUB_SHA"` against every generated note before checking production.
