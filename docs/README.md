# How this website works

This is Justin Lo's engineering portfolio, at [www.justinchlo.ca](https://www.justinchlo.ca).
Words, photos and code all live in one GitHub repository (a "repo": a shared folder that remembers every change).
When a change lands on the main copy, a hosting service called Vercel rebuilds the site and puts it online.

<picture><source media="(max-width: 640px)" srcset="diagrams/system-phone.svg"><img src="diagrams/system.svg" alt="Block diagram of the whole loop: Justin's edits, directly or through Claude Code, reach the GitHub repo, Vercel builds and serves the site, and the visitor's browser runs it." width="100%"></picture>

## The loop, one step at a time

1. Justin edits words or uploads photos on github.com, or asks Claude for a change.
2. Claude Code (an AI coding assistant) works on a branch, a side copy, and opens a pull request: a "please merge this".
3. Justin merges it. His own edits can go straight to `main`, the live copy.
4. If an iPhone photo arrived as HEIC, a small robot on GitHub turns it into a JPG.
5. Vercel notices the change and builds the site into plain web pages.
6. Vercel's edge network (servers spread around the world) holds the finished files.
7. A visitor types the address. The domain name (registered at Porkbun) points them to Vercel.
8. Their browser shows the page, then adds scrolling effects, drawings and clicks.

Two things come from the side. Videos play from YouTube.
Circuit board views are drawn ahead of time from KiCad (circuit design software) files.

## Where to go next

| Page | Read it when you want to |
|---|---|
| [Changing things](1-changing-things.md) | edit words, add photos, or ask Claude |
| [Build and deploy](2-build-and-deploy.md) | know what happens after a merge, or why it failed |
| [In the browser](3-in-the-browser.md) | know what runs on a visitor's screen |
| [Skills and tools](4-skills.md) | see what Claude and the site are built with |

The [phone-audit](phone-audit/) folder holds phone screenshots from a past layout cleanup.

## Which folder is which

| Folder | What is in it |
|---|---|
| [`assets/`](../assets/) | photos, captions and Justin's notes, one folder per page |
| [`src/`](../src/) | the site itself (the folders below) |
| [`src/content/`](../src/content/) | the words the site is built from |
| [`src/pages/`](../src/pages/) | one file per kind of web address |
| [`src/components/`](../src/components/), [`src/layouts/`](../src/layouts/) | reusable page pieces and the shared page frame |
| [`src/scripts/`](../src/scripts/) | code that runs in the visitor's browser |
| [`src/data/`](../src/data/) | facts the pages read, such as circuit board details |
| [`src/styles/`](../src/styles/) | colours, fonts and spacing |
| [`public/`](../public/) | files served exactly as they are (icon, board drawings, sounds) |
| [`scripts/`](../scripts/) | helper programs run by hand, mostly for circuit boards |
| [`inbox/`](../inbox/) | drop zone for raw material Claude should write up |
| [`docs/`](./) | you are here |
| [`.claude/`](../.claude/) | instructions Claude follows: skills and helpers |
| [`.github/`](../.github/) | the photo-converting robot |

The design rules are in [DESIGN.md](../DESIGN.md). Claude's working notes are in [CLAUDE.md](../CLAUDE.md).
