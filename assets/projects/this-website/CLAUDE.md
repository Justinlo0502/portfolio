# This Website: instructions for Claude

Standing instructions for this block. The words on the page live in
`content.md`; this file says how to write and build them. Claude reads it on
every `/update-claude-content this-website` run. Write anything here in plain
sentences.

## Sources

<!-- Where technical facts come from: a GitHub repo, a report PDF, slides,
     KiCad files. Claude writes technical content only from these. -->
- This repo.
- `docs/` (how the site works, top-down).
- `src/data/diagrams/` (the block diagrams; the page and the docs draw from the
  same files).

## Photos and videos

<!-- Cover photo, photos that must (or must not) appear, which file goes where. -->
- `this-website-icon-640.png` is the cover. It stays first in `captions.txt`.

## Voice and facts

<!-- Things that must stay true or stay said a certain way: names, awards,
     links to people, jokes to keep. -->
- Justin writes the story himself (why, what was learned, what broke). Leave a
  `TODO(Justin)` where it belongs; never write it for him.
- Say plainly that the site was built largely with Claude Code. Don't claim the
  code was written by hand.
- Short, top-down, plain and a bit lighthearted. No counts.

## Don't

<!-- Anything Claude should leave alone on this page. -->
- Don't turn the page into documentation. The detail lives in `docs/`.
