# Changing things

[Back to the overview](README.md)

<picture><source media="(max-width: 640px)" srcset="diagrams/words-phone.svg"><img src="diagrams/words.svg" alt="Block diagram of the words pipeline: Justin's notes are drafted into content.md, then synced into the page file the site is built from." width="100%"></picture>

## The words pipeline

A "block" is one folder in `assets/` that belongs to one page, such as `assets/projects/healfy/`.

1. **Rough notes** go in the block's `CLAUDE.md`. Bullets, half sentences and links are fine.
2. **content-drafter** (a Claude helper) turns the notes into clean words.
3. **content.md** holds those words in plain text. Justin can read and fix it on a phone.
4. **page-syncer** (a second helper) copies the words into the page.
5. **The page file** (usually `index.mdx`: text plus a few photo tags) is what the site is built from.
6. The syncer then rewrites `content.md` so it matches the page again.

Run `/update-claude-content <page name>` in Claude Code for the whole chain.
Run `/update-asset-content-all` after editing `content.md` yourself.

Editing `content.md` alone does not change the site. One exception:
`assets/aboutme/content.md` is read directly by the About page.

## Four ways in

### 1. Edit words on GitHub

Open the page file, click the pencil, change the text, then **Commit changes** (save).
The [main README](../README.md) lists which file belongs to which page.
This skips the pipeline above and goes live after the next build.

### 2. Upload photos

Open the block folder, then **Add file**, **Upload files**, **Commit changes**.
An optional `captions.txt` sets captions and order, one line per photo.
iPhone HEIC photos uploaded to `main` are converted to JPG automatically.
Photos are never cropped. More in [assets/README.md](../assets/README.md).

### 3. Leave rough notes for Claude

Write in the block's `CLAUDE.md`, then ask Claude to run `/update-claude-content`.
Claude should not invent personal stories. A gap becomes a `TODO(Justin)` question.
For a whole new story, there is also the [inbox](../inbox/README.md).

### 4. Ask Claude for a site change

Say what you want in plain words. Layout, animation, new pages, all of it.
Claude reads [DESIGN.md](../DESIGN.md) before touching how things look.
It works on a branch and opens a pull request with a preview to look at.

## Videos

Videos are not kept on the site. Drop the file in a block folder and ask Claude to upload it.
It goes to YouTube as unlisted, the page links to it, and the raw file is removed.

## Who may merge

Justin. He is the only merge button.
The one automatic exception is the photo converter, which saves its JPGs straight to `main`.
