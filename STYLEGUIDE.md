# Engrove AI design guide

Start with the reader's question. A visitor should be able to tell what the site is, who writes it and what they can do next. Let the evidence be easy to reach.

## One visual system

- [stylesheet.css](stylesheet.css) owns the palette, type families, reading measure, focus, page headings, spacing and reusable controls. Change these shared values once. Keep the warm paper, dark ink and orange accent. Use the deeper orange for links on light backgrounds.
- [site.css](site.css) contains layout and responsive components. Keep scoped example, timeline and dialog layouts in experiment.css, history.css and privacy.css. They inherit the same tokens. The dark illustrated story is an intentional reading surface within the common page.
- The build emits one content-versioned stylesheet on every route including the error page. Use the shared header, footer and page introduction. No page-specific font downloads, remote dependencies, inline overrides or parallel themes.
- Keep one primary heading. The home hero has the journal introduction and one main action. Section pages use an eyebrow, title and short introduction. Articles use the same structure with the author's name and a comfortable reading width.
- Keep the main navigation about people’s tasks. Put the remaining destinations under More and offer a compact Menu. Mark the current section. Every link must work without JavaScript. Avoid motion for readers who ask for reduced motion.
- Use the common search, select and reset controls. Provide text labels and visible keyboard focus. Reserve space for the actual option text. Keep interactive examples optional and show their main result in plain text.
- Give people the story first. Put technical exports within reach through Read offline, the footer and For agents. Publish the machine-readable routes through metadata, the section index and feeds. Never hide substantive evidence from readers.

## Reading across topics

Show short topic links as siblings of the story link on a card, so a reader can open either one. Keep the same links near the byline. Send them to stable headings on /topics/ with a definition, source and reading suggestions. Give each related AI idea a short explanation in the article. Keep related reading after the evidence. Avoid repeating a glossary in the hero or putting keywords into article titles for search engines.

Keep Tech Sheet navigation close to the introduction. Link to real headings, allow keyboard navigation without scripting and highlight the current destination. Readers should be able to go straight to an example or a diagnostic step.

## Before publishing

Read AGENTS.md and PUBLISHING.md. Check compact and wide navigation on both sides of each breakpoint. Review the home page, an index, a long article, the interactive example, the journey and the update log. Test the smallest width, landscape, tab order, Escape, reduced motion and a static reading path. Verify that every page uses the same compiled sheet and that shared components compute to the same styles. Preserve bylines, evidence, human-readable summaries and stable public links.

## The front page

Keep the introduction short enough for a reader to see the newest headline in the first phone viewport. Place the trefoil beside the heading. Lead with the newest article across all sections and three earlier headlines, each with a small illustration, date, author and category. Separate article order from the site update log and the illustrated journey. Follow with short, descriptive routes into the sections. All titles and destinations must work without scripts.

This hierarchy draws on [Yu and Kong’s smartphone experiments](https://www.sciencedirect.com/science/article/abs/pii/S0020025515004363) and [ONS guidance on descriptive headings](https://service-manual.ons.gov.uk/content/writing-for-users/structuring-content). These are design inputs. Our layout tests measure placement and access. They cannot establish reader comprehension.

## Machine access

Under the home introduction, keep three short, visible links with their literal paths. Let them wrap on phones and preserve the first headline in view. Use the existing quiet text colour and visible keyboard focus. Keep the primary action for readers. In the agent guide, group machine endpoints separately from pages for people. Show each file path, media type and uncompressed bytes without requiring hover, scripts or an expanded menu. Keep the article scope note close to the evidence.
