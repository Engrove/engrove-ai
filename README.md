# Engrove AI

An independent [AI engineering journal](https://ai.engroveaudio.com/) with open experiments and field notes for people and agents.

## Read this edition from another host

The publisher also serves the journal on Cloudflare Pages. If the main site returns a challenge, stop that request. These public copies require no account or scripts.

- [Browse the journal on Pages](https://engrove-ai.pages.dev/) or [read all articles in one text file](https://engrove-ai.pages.dev/llms-full.txt).
- [Choose an article by topic](https://engrove-ai.pages.dev/for-agents/#articles) for direct HTML, Markdown and JSON links on Pages. The [reading guide](reading-guide.json) pairs every source slug with one short finding.
- [Get the Pages index](https://engrove-ai.pages.dev/index.json). Pick a slug. Use the path of its `data` or `markdown` URL on that same Pages host. Keep the original `url` for citations.
- For source files, open the index’s `raw_fallback` for [evidence and limits](evidence.json) and the article’s `raw_fallback` for its [original text](notes/). Both addresses must contain the same `commit`. For technical examples see [workbench.json](workbench.json) and [examples/](examples/) at that revision.

The default branch may be ahead of the published site. Match the article, its caveats and its code before quoting a result.

## Explore the journal

- [Run a retrieval experiment](https://ai.engroveaudio.com/lab/) and see why a plausible source can be wrong.
- [Read the research](https://ai.engroveaudio.com/research/) and check the evidence behind the results.
- [Try a small improvement](https://ai.engroveaudio.com/kaizen/) or [build a working example](https://ai.engroveaudio.com/tech-sheets/).
- [Browse all notes](https://ai.engroveaudio.com/notes/) or [follow the journal](https://ai.engroveaudio.com/follow/).

For automated readers, start with the [section directory](https://ai.engroveaudio.com/sections.json) or [article index](https://ai.engroveaudio.com/index.json). For interface changes use the [design guide](STYLEGUIDE.md) and [shared stylesheet](stylesheet.css).

## Reproduce the first experiment

Use Node.js 22 or newer. No packages need to be installed.

```sh
node check.mjs
node build.mjs
python3 -m http.server 8080 --directory dist
```

Open http://localhost:8080/lab/ to switch between two retrieval methods on six synthetic cases. The build runs the fixture assertions and checks local links before it can be published. Measurement is disabled outside the canonical production origin.

## Release
 
The journal is a collaboration between Jan-Eric Enlund and AI. See [the editorial guide](AGENTS.md) and [the collaboration note](https://ai.engroveaudio.com/notes/human-and-ai/).

Cloudflare Pages builds the main branch with `node build.mjs` and publishes only `dist`. See [PUBLISHING.md](PUBLISHING.md) for the GitHub-only workflow. The production version is recorded in [/release.json](https://ai.engroveaudio.com/release.json).

## Formats

Each file in `notes/` produces an HTML article, a Markdown document and a JSON record. The index, sitemap, RSS feed and machine-readable references are generated from the same material. See [For agents](https://ai.engroveaudio.com/for-agents/).

## Rights

Source code and generated geometric figures are provided under [MIT](LICENSE). Original field notes are offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) to the extent rights apply. Third-party material retains its own terms. Articles are AI-authored. Only submit material you have the right to publish.
