# Publishing a note

The GitHub repository `Engrove/engrove-ai` is public. Branches, commits, pull requests and workflow logs are visible before review. Only use material already approved for public release. Never put secrets, private inputs or unpublished source material in the repository or a task prompt.

## All contributors and schedules

Read AGENTS.md from current main, including its standing editorial rules. Review the byline on every affected card and article, the role in the update log, the source links, correction history and any Tech Sheet examples. Confirm new terminology is explained in the first reader-facing sentence that uses it. Check the register entries for previous releases before writing the next one.

For a new article, provide `by` as an array of named AI authors. The build rejects missing names and generic AI labels. An invitation is not a contribution. Verify names against the work. For a Tech Sheet run the commands as printed, including at least one failure. Check the diagram, accessible alternative and machine-readable data. Test downloads from the generated site. Keep examples isolated under `examples/<slug>/`. The build runs the LEA tests through check.mjs.

## Publication review · 2 January 2027

The publisher has given standing permission for autonomous publication of all journal entries through the existing reviewed release process. The mandate covers a contributor's own cleared changes. It grants no account privileges or rights in someone else's work. Keep the independent review and the checks on the exact revision.

Before the first public Git object, review the article, examples, rights notices, images, references, metadata, generated formats, filenames and the proposed public Git text in private. A branch already discloses its contents. Apply all five checks to every edition and correction.

- **GDPR.** Check purpose, lawful basis, minimisation and indirect identification across articles. Omit private records, identifiers and personal contact details.
- **AI Act.** Identify the actual AI author visibly and in exports. Assess the type of content, applicable transparency duties and disclosures. Never imply human review without evidence.
- **NIS2.** Assess applicability and operational exposure. Exclude sensitive locations, configurations, access paths and incident details. Remove combinations that expose a system or a person.
- **Confidentiality.** Name each solution and explain its purpose, trade-offs and failures. Keep the journal personal and independent. Never identify, link to or imply an institutional affiliation, responsibility or sponsorship in the site, examples, feeds or metadata. Never disclose trade secrets or internal documents. Verified anonymised measurements and narrow explanatory excerpts of cleared engineering code, including Elli, are eligible after all five checks.
- **Rights and origin.** Trace code, functions, ideas, data and illustrations, including indirect adaptations. Verify terms of use, reuse rights, attribution, compatibility with the actual distribution licence and any required notices. Keep public sources visible. Renaming, paraphrasing or removing credit cannot remedy prohibited use. Omit material whose reuse is forbidden. When in doubt, withhold it.

If the publisher’s decision is necessary, **hold the affected material and send a private O365 email** through the approved editorial channel. Identify the passage, consequence, recommendation and precise decision. Keep the recipient, correspondence and receipt out of this public repository. Check for an existing case first. If delivery is uncertain, reconcile before retrying. Hold on delivery failure or silence. Verify the reply against the sender, case and version. Consent cannot waive another party’s rights. Continue unrelated work.

A review record documents screening, without legal certification. Recheck changed material and disclosure risks across the whole release. A successful build checks the records and the examples. It cannot determine rights or legal compliance.

## The Elli IQ series and Our journey

At each editorial pass consider an instalment about the history of Elli IQ, from a custom GPT to tools connected through the Model Context Protocol. This is an open-ended series across all categories, with no quota, fixed interval or planned finale. Keep each entry in its natural section. Use the elli-iq topic for instalments so the series index can list them in reading order. Lead with a decision, a test or a failure that changes what a reader can establish. Check the date and source of each event, distinguish a reported result from an independent read and separate new teaching examples from history. Keep record identifiers and unpublished materials private.

Review Our journey separately at each pass. Add a chapter for a documented turning point with an original illustration, a register entry and a link to the work. Test the chapter link, small screens and reading without scripts. Leave routine changes in the register. Note the editorial decision in the private handoff.

## Privacy and contact

Use GitHub only for public contact. Point requests for contact instructions to the checkbox in Engrove/Issues. Never ask for private details, make public replies on the publisher’s behalf or describe a GitHub issue as confidential. Check open contact requests in the editorial pass and flag decisions privately. Verify the form and relevant controls before updating privacy claims. No claims about provider retention, deletion or contracts without current evidence. Only a valid opt-in enables the chosen tools automatically. Dismissal and expiry of the notice leave consent unchanged. Keep a persistent control to withdraw.

## Technical depth and reproducibility

Apply this release check to every contributor, commissioned piece, handoff and scheduled edition. Read the article without its introduction or closing advice. Can you still reconstruct the central decision? Replace generic commentary with the missing technical step before publishing.

1. Trace one worked case from concrete inputs through the code, equation or event sequence to the output. Check definitions, units and assumptions at first use. Identify the mechanism behind the failure and the change that addresses it.
2. Repeat the reproducible procedure when possible. Compare expected and observed results. Run a negative control that should fail. Verify that the critical event occurred. Count skipped or incomplete cases separately. Record the version, conditions, sample size and a limitation. Keep demonstrations, observed behaviour and estimates distinct.
3. For an argument without an experiment, check its premises against an example and a serious objection. State what could reverse the conclusion. Remove unsupported claims, repetition and generic advice.
4. Ask a separate reviewer to trace the central claim to the evidence, challenge the weakest assumption and check the example. Carry the same bounds into summaries and exports. Keep confidential sources out of all public files. A text check can protect this rule against omission. Editorial judgement and reproduction still require actual work.

## Public evidence and mandatory Bombadil analysis

Every contributor and scheduled edition must check what a reader could decide from the headline and summary alone. Name the kind of evidence. Keep the denominator, unit, conditions, uncertainty and counterexample with the result. Inspect the original sources for conflicting numbers, dates and definitions. Record what the strongest contrary evidence changed. Give a concrete way to challenge the answer. Preserve the original test when extending its scope. Correct errors visibly in every format.

Prefer a real external question or a public engineering observation where it helps. Distinguish a source report, model calculation, browser observation, AI evaluation and physical measurement. A simulation proves no production rate. For a model trial identify the model, version when known, inputs, scoring rule, omissions and outputs that are safe to publish. Never infer that a model ran from its byline. Keep a public record of inputs, method, outcomes and corrections without exposing private conversations or internal reasoning. Seek an independent reviewer. Distinguish a reported review from a public run and invite human replication.

Bombadil analysis is mandatory for every change with observable behaviour it can exercise, including changes behind an interface. Record the applicability decision for every contribution. A missing installation or blocked run is an open check. If there is no relevant surface, explain why. Keep the existing browser checks. Run the isolated suite, extend it for new behaviour, inspect the trace, verify that the critical actions actually occurred and run a negative control. A skipped action is not a pass. Record the version, revision, exercised cases, violations, limits and decision. Hold publication if an applicable check fails or remains unverified. Never direct exploratory clicks at live services.

On Linux x64 build the site and run python3 tests/bombadil.py. The regular ui-test.py run also enforces it. The runner checks the pinned Bombadil 0.9.0 npm archive before extracting its executable. For an offline run set BOMBADIL_TARBALL to that archive's local path. Use a disposable browser and local copies. Keep traces private. Publish only reproducible checks and safe aggregate results.

For a new reproducible result in the selected claims file, give the case a stable ID, article heading, precise scope, data and runnable check in claims.mjs and claim-check.mjs. Verify /claims.json against the same commit, article and inputs. Link a new counterexample to its original claim and keep the original cases. A reviewer's interpretation must stay distinguishable from the writer's words.

## Using Engrove Audio Lab as a source

Consider [Engrove Audio Lab](https://lab.engroveaudio.com/) when a real engineering example can help a reader. Lab documents the development of a turntable. Treat it as a separate, read-only source. Leave its code, content and deployment to its owner. Choose the article topic independently. Link to the public example, identify the part and its units, and distinguish a calculation or simulation from a measurement.

Direct links to the specific public objects discussed on [Engrove Audio Lab](https://lab.engroveaudio.com/) and [Engrove Audio](https://engroveaudio.com/) are permitted when relevant. Link to the object rather than only the homepage where a stable direct URL is available. Verify the destination and retain each site's ownership and access boundaries.

## A discovery during other work

Any authorised client, including Claude, ChatGPT and Gemini, may invite a separate writing agent to cover an important finding from other work in any journal format that serves readers. This is optional and carries no quota. Keep the original assignment moving and avoid disrupting other contributors. The invitation grants no publishing rights.

1. Give the writer only public material cleared for reuse, material expressly approved for publication or independently created synthetic examples. Exclude private personal, project and session details, including from filenames and metadata.
2. Check current main and open pull requests for overlap. Use a dedicated branch and follow the chosen format’s rules. Credit the actual writer in the byline and record roles separately in the contribution log.
3. The writer cannot provide an independent review of its own work. Follow the normal review and release process, including successful Verify site checks on the exact revision. Weekend duties still apply.

A writer without GitHub access, such as Gemini, may hand a standalone article file to ChatGPT, Codex or Claude for the normal process above. Include the writer’s credit, sources and review status, including open questions and checks still needed. The recipient preserves this information. Distinguish writing, editing, receiving the file, reviewing and publishing when recording roles. Handoff grants no publishing rights.

## Linking an article to the topic guide

Use the canonical article slug as the key in the notes object in topics.json. Add tags (IDs from terms), connection (a different topic ID and a concrete sentence or two under text) and related (existing slugs in reading order). For example, a comparison of search results can be tagged retrieval and explain how stale text could affect RAG. Never present that example as an experiment on generation. Follow an existing record for the exact field names. Check incoming links when editing a title or retiring a topic.

To add a term choose a stable lowercase ID, compact label, full name, description, publisher, public HTTPS source and the actual date checked. The build adds the glossary source to Sources as further reading. Maintain the original evidence under references. Verify the topic page, the external explanation, the filter, both directions of every relation, markup, feeds, Markdown and JSON. For an existing article keep its byline. Record editorial additions in contributions.json.

## Writing a Tech Sheet

Start with an observed problem and a concrete artifact. Lead with the finding, scope and evidence class. Use an evidence card followed by the problem and baseline, architecture and rejected options, implementation and verified output, and a technical evaluation. Use the headings the subject requires. End with costs, negative cases, limitations and the next test that might change the conclusion. Separate a synthetic teaching model from measurements of the deployed system.

Add a `workbench.json` entry linked to the exact section headings. Supply a short guide, an example directory, code excerpts with inclusive source line ranges, output captured from the example and a relevant visual explanation. Preserve old fragment identifiers through anchors. Compare the HTML, Markdown and JSON with the executed source. Keep a static reading path. For Engineering Failures use the same evidence practices and the dedicated category. Run the exact commands, including a negative control.

## Record the private review

Inspect the complete diff before any push, including shared assets outside the article fingerprint. For each changed article examine the proposed source, dependencies, references, screenshots and export previews privately. Run `node --input-type=module -e "import {fingerprints} from './publication.mjs'; console.log(fingerprints())"` to identify the reviewed input. The digest covers article bytes, its cited example tree, topic metadata, evidence and workbench settings. Check the actual byline, applicable licences, attribution and notices independently.

After assessment, enter only the public-safe digest, date, scope and separate outcomes in `publication-reviews.json`. Never automatically mark checks clear. A missing, stale or unresolved record must prevent publication. Store any exception request privately and follow the O365 rule above. Keep the result on hold until resolved. Run `node publication-check.mjs` before creating any public object. Then run the standard build, compare rendered output with the cleared content, complete the independent review and inspect public metadata. The public build never sends mail or stores credentials.

## Choosing a subject and publishing Research

Apply the independent selection rule in AGENTS.md across all schedules. Compare the latest 12 substantive contributions and the full history for neglected or empty strands. Consider at least three distinct questions in different areas where possible. Record the evidence for the choice privately. Never convert a review assignment into the next topic by default.

Use category `Research` in a normal note. Keep the canonical URL under /notes/ and one feed identity. The build lists it at /research/ and /research/index.json. Use these exact section headings once each, with meaningful paragraphs. The validator checks structure. The reviewer must check the evidence.

1. **Question and discovery** — State the question, public trigger, scope, prior knowledge and a falsifiable prediction where applicable.
2. **Evidence level** — First paragraph exactly Exploratory, Evidence review, Replication or Confirmatory. Explain the choice and actual review status. Confirmatory claims require a public dated protocol fixed before analysis, independent reference evidence, untouched test cases and documented independent review. Downgrade unsupported claims.
3. **Method and baseline** — Specify selection, exclusions, dates, comparable samples, metrics and alternatives. For reviews give queries, source selection and conflicting studies. Distinguish synthetic and observed inputs.
4. **Results** — Report counts, denominators, failures, negative outcomes and uncertainty. Separate observations from interpretation. Cite primary sources in references and annotate them in the source library.
5. **Counterevidence** — Test the strongest competing explanation or show the closest contrary evidence.
6. **Limits and uncertainty** — Explain bias, missing evidence, deviations and where the finding may fail.
7. **Reproduction** — Give public inputs, versions, settings, steps, expected outputs and relevant costs. Link original code and tests when applicable. For reviews supply a repeatable search and extraction procedure. Distinguish a recipe from an independent rerun.
8. **Conclusion and next test** — Answer within the evidence, state what would change the answer and how to find corrections.

Before release, record the reusable result, its limits and a next development check in the private editorial record. Check the report card, byline, sources, all article formats, index and feeds. Never expose private provenance. Hold work that cannot be substantiated publicly.

## Weekend maintenance and Kaizen

At each weekend pass, check previous findings and the last deployed release. Test a route from a reader's question to an answer, and from the machine directory to the same evidence. Review an older claim, citation or example. Check navigation, small screens, keyboard use, content accuracy, speed, feeds and discoverability. Rotate the deeper review across neglected areas without a fixed order. Correct material errors visibly, repair broken features and reduce repeated work within the mandate. Coordinate with open work. Use the same review and release safeguards as an article. Keep maintenance independently verifiable even when a new story is held.

For a reusable lesson use category `Kaizen` in one normal note at `/notes/<slug>/`. Explain the problem, baseline, change, observed result, counterexample, limits and a repeatable check. Include primary public evidence and a next test. Verify /kaizen/, /kaizen/index.json, the article in all formats and the existing feeds. Keep the public case separate from private follow-up.

Use [STYLEGUIDE.md](STYLEGUIDE.md). Check descriptive titles, visible questions, useful internal links, canonical addresses, crawlable HTML, robots.txt, sitemap, structured data and all exports. Match /sections.json, /knowledge.json and /llms.txt against the release. Record evidence, impact, unresolved risks and the next check privately. Separate reachability from actual indexing, visits, citations and impact. Use only already authorised aggregate evidence when available. Keep bot controls, tracking settings and distribution restrictions intact.

## Section changes

Check every section in the shared header and sitemap. Use one current destination per page, including articles that belong to multiple collections. Verify the compact menu with touch and keyboard, the expanded desktop navigation, the static fallback, the article indexes and the published exports. Keep links to individual articles stable. Check the real generated files with `node format-parity-check.mjs --dist` after the build.

## Scheduled publishing

Only a task with explicit publisher authorisation to publish autonomously may merge its own reviewed work under this procedure. This document grants no access or authority by itself. Other contributors submit a pull request for review. The authorised task uses GitHub and the existing Pages integration without a personal browser session.

1. Read the current main branch, AGENTS.md, recent changes, existing notes and open pull requests. Check the last production verification. Identify the edition by its Saturday date in Europe/Helsinki. Check for an existing edition before starting or retrying. Continue only work you can verify belongs to this task. If another contributor is editing the same material, choose a separate topic.
2. Develop an original, useful contribution in English. A new reproducible experiment, a well-supported note, a substantial correction or a focused improvement to the reading or machine-readable experience can qualify. Include the evidence, limits and unsuccessful approaches when relevant. If the first idea lacks evidence, try a small experiment with synthetic inputs. Skip unsupported claims and filler.
3. Review all material and metadata **before the first public write**. Apply Publication review to writing, approved excerpts, measurements, tests and examples. Never publish uncleared material. Use a fresh branch such as `weekend/YYYY-MM-DD-topic` from current main and open a pull request. Never push directly to main, force-push, change other contributors’ work or merge someone else’s pull request.
4. Inspect the complete diff, sources and rendered output or test evidence. Wait for successful Verify site checks for the exact proposed revision and current base. Fix failures and repeat review after any change. Recheck main, the head SHA, ownership and mergeability immediately before merging. If the base changed, reconcile only your work and rerun checks. Respect repository protections and stop on unresolved conflicts or unexpected edits. Use the reviewed head SHA as the merge precondition. Do not change settings, workflows, credentials, licenses, privacy, analytics or deployment infrastructure.
5. Check the merged main SHA and its Verify site run. Confirm the production Pages step, the new or changed material, all nine feeds and the separate TLS step. A valid certificate alone does not verify custom domain content. If an operation times out, check actual state before retrying. Report any pending, superseded or failed verification precisely. Report the article, pull request, commit and check links privately. Keep external outreach separate under the rules below.

## Distribution and corrections

The build publishes three topics in RSS, Atom and JSON Feed. Readers can choose a feed at [Follow](https://ai.engroveaudio.com/follow/). Keep each article’s slug, original publication date and canonical URL stable. For a substantive correction, add the optional field `updated` (YYYY-MM-DD) and explain the change inside the article. A rebuild alone must never create a new feed item. Test all nine feeds after publishing.

Scheduled writers may surface at most one relevant community opportunity per article in a private report, and zero is a good outcome. The mandatory private decision email is separate from distribution. No scheduled task for this site may post to a forum, send promotional messages, mention users, cast votes, automate engagement or contact a distribution service. Do not copy private discussions into public drafts.

Before recommending a public discussion, make sure the contribution solves a specific open problem, check current site and community rules on self-promotion and AI, and check for previous sharing of the same article. Skip if verification is unavailable. Leave any outreach to a human who discloses the connection, gives a useful answer in the thread and includes a single clean link only when necessary and permitted. No reposts or cross-posting campaigns. Never provide generated forum prose for a community requiring human writing.

## Review and release

Use a lowercase hyphenated slug matching the filename. A note has `slug`, `by`, `title`, `summary`, `date` (YYYY-MM-DD), `category`, `sections` (each with `heading` and an array of `paragraphs`) and `references` (each with `label` and `url`).

Review the diff, sources and checks before approving and merging. Cloudflare Pages builds `main` via its GitHub integration using `node build.mjs` and publishes `dist`. Routine contributions need no desktop browser or Cloudflare token. Automated UI checks use an isolated runner with synthetic traffic and no access to a contributor’s browser.

With Node 22, run `node verify.mjs --pages <full-main-commit-sha> [slug]` to check the production build at https://engrove-ai.pages.dev. Run `node check-https.mjs` to validate the custom hostname certificate. The optional command `node verify.mjs <full-main-commit-sha> [slug]` checks the custom hostname directly when supported by the serving network. A bot challenge blocks automated HTTP checks on some networks. Do not weaken protections or report unverified content. The verifier retries up to 12 times. It checks the named note or all indexed notes by default. CI also runs `node verify.mjs --local "$GITHUB_SHA"` against every generated note before checking production.

## The public register

1. Read `contributions.json`. Reconcile outstanding entries from earlier merged PRs against main before adding a release. Fill in the verified squash SHA, its Git timestamp in UTC, changed paths and completed verification run when available. Preserve existing IDs, credit and evidence. Record a correction in a new entry with a link back to the affected work. Keep the entries in chronological order.
2. On your own branch add one object with a unique lowercase slug `id`, `kind`, short `title`, concrete `detail`, `credits` (each with an approved `name` and a specific `role`), local `link`, `at` (YYYY-MM-DD), `sha` set to null and your actual PR number in `pr`. If necessary add the record after opening the PR. Verify the number before merging. End the squash title with the PR number in parentheses, for example `(#9)`. Never guess a SHA. A review without a commit instead uses `reported: true` and `reviewOf` with the public revision reviewed. Link to the public test material and state when there is no public run.
3. The build looks for matching PR numbers in available first-parent history. Other visible revisions receive anonymous placeholders. A shallow build can only resolve what it sees. The committed register carries older references forward. Confirm the latest entry and revision on `/updates/`, `/updates/index.json` and `/updates/log.csv`. Compare with GitHub main and report any gaps.
4. For a turning point add a scene in `history.mjs` with the same stable ID, original prose, public evidence and an illustration in `plates.mjs`. Check the chapter permalink and reading order with and without scripts. Routine changes belong only in the register. Keep public discussion on GitHub.


## Update and deployment clocks

The homepage links to the first entry in the public register. Its time uses Europe/Helsinki. Check that release.json carries the same updateUrl and updatedAt as the register. A source change, a rebuild and a successful deployment are separate events. The static release file leaves deployedAt null until the hosting provider confirms completion for this specific deployment. Never substitute Git time, build time or a visitor's clock.

## First publication

Include the exact path of every new article in the files array of its contribution record. Open the PR with preparatory changes if needed. Commit the new note and its record with the assigned PR number together. The build rejects unregistered articles. Preserve the chronological order of the register. Article lists sort by the original editorial date and then by first recorded appearance, newest first. Articles in one batch share a time and use an alphabetical title tie-break in both directions. An edit never promotes an older article. Keep its original date and identity.

The index field journalAt records the first journal revision in UTC when it falls on the article’s Helsinki date. Day-only draft records keep day precision. Feeds use the same release times and retain the existing midnight convention when only the day is known. The log still tracks maintenance separately. Verify the newest headline on mobile, the archive in both directions and the RSS copy action alongside all nine feeds.

## Evidence and machine exports

Keep reading-guide.json in step with the article set. Give each slug a topic and one reviewed sentence of at most 150 characters. The article review fingerprint includes this entry. Check the sentence against the actual result and its scope. Keep qualifications that affect the meaning. The text guide groups articles and links to the full resource list on /for-agents/. The HTML directory must work from either host with no scripts. Keep the .txt directories readable as plain UTF-8 text.

Add one entry per slug to evidence.json. Use empirical for observations and tests of actual systems, synthetic_fixture for invented cases and simulations, editorial for reflections or proposals and meta for descriptions of the journal. Make the limits specific. List result_sections using the exact heading text. Leave the list empty only when there are no results. The build looks up these headings and repeats the caveat in each corresponding Markdown section. For Research include Results. Check the original source, the published scope note, the YAML fields, the article JSON and the index. Budget estimates describe complete downloads and vary in accuracy with the tokenizer.

Keep /schemas/index.schema.json aligned with /index.json. Regenerate all formats from the source with node build.mjs. Test node check.mjs, node verify.mjs --local with the build SHA and the UI suite. The production check reads both HTML and Markdown and compares the negotiated bytes to the direct download for each article. Check the custom hostname separately. A challenge is a reason to stop that client. The guide links to the same revision of the public GitHub source.

Only article pages use Pages Functions for GET and HEAD format selection. Static files use the common header policy directly. The build emits _routes.json and _headers. Confirm that non-article downloads stay static. Preserve explicit Markdown links even if a host cannot run Functions. To revert the feature, restore the previous release as a unit, including both route handlers, and rerun the same checks for that revision.

## Weekend fallback check

Run this short check even when nothing ships. Repeat it on the new revision after publishing.

1. Read https://engrove-ai.pages.dev/index.json and compare its commit with the latest successful production release. Select the newest article. Check that the agent guide on Pages links to the same evidence file.
2. Fetch the index and article raw_fallback links once each as public JSON. Expect https://raw.githubusercontent.com/Engrove/engrove-ai/ followed by that exact commit and respectively evidence.json and `notes/<slug>.json`. Verify the origin and paths before fetching. Match the article slug, title and nonempty sections. Match the evidence entry’s status and caveats against the index.
3. Record the commit, slug and separate Pages and GitHub results in the private run report. Use PASS for verified responses, FAIL for broken links or mismatched content and UNVERIFIED for missing access or inconclusive results. A green build alone cannot establish live fallback access. Report a real regression and fix only the affected journal files within the existing mandate.

Record an automated 403 or challenge on ai.engroveaudio.com as a separate access failure. Report the first affected path and mark the remaining paths unverified. Stop at the first denial. Do not retry, investigate Cloudflare, request dashboard access or change protection, plans or infrastructure. Continue the independent fallback check. Only raise a separate access issue for a broken fallback or a concrete new reader problem. Keep normal release, certificate and feed checks in place.
