# Adding photos, projects and build logs

> **Just adding photos?** Upload them into `photos/<section>/<slug>/` on GitHub and the
> site updates itself in about two minutes. Captions, order and covers are explained in
> [`photos/README.md`](photos/README.md). Everything below is for writing stories.

Everything on the site is a folder of Markdown plus the photos that go with it.
Photos live **next to the text that uses them**, not in one big assets folder, so
each story stays self-contained and Astro resizes and compresses them at build time.

## Where things go

| What | Folder | Shows up on |
|---|---|---|
| A project write-up | `src/content/projects/<slug>/index.mdx` + photos beside it | Academic or Personal tab, its own page, the home deck |
| A build-log entry ("week 3: first board back") | `src/content/journal/<yyyy-mm-dd-slug>/index.mdx` with `project: <slug>` | The project's **Build log**, in date order, and the Journal |
| A design team | `src/content/teams/<slug>/index.mdx` | Design teams |
| A job | `src/content/experience/<slug>.md` (logo beside it) | Experience |
| A hobby | `src/content/outside/<slug>/index.mdx` | After hours |
| Photos for a page (no writing needed) | `photos/projects/<slug>/`, `photos/teams/<slug>/`, `photos/outside/<slug>/` | That page's gallery, automatically |
| Raw photos and notes for Claude | `inbox/<slug>/` | Nowhere until written up |

## Photos in a post

Photos in `photos/<section>/<slug>/` need none of this. Use frontmatter when a
photo belongs at a specific spot in the story or needs a hand-written caption;
those come first, then the folder's photos follow.

```mdx
---
title: FPGA Music Synthesizer
cover: ./cover.jpg          # the big photo at the top
coverAlt: The synth on the bench with the keyboard plugged in
gallery:
  - src: ./board-front.jpg
    alt: Front of the board
    caption: Rev B, first power-on
videos:
  - url: https://youtu.be/...
---

Text in your own words. Drop a photo anywhere in the story:

![The scope trace of the first note](./first-note.jpg)
```

Any phone photo works. Keep originals under about 10 MB and use JPG or PNG
(Claude converts HEIC). Videos go on YouTube or Vimeo; paste the link under `videos:`.

## Telling a project as a story

Write the project page as the finished feature (what it is, how it works, the result),
then add a Journal post with `project: <slug>` each time something happens: parts arrive,
a board comes back, a bug finally dies. They appear as a dated **Build log** on the project
page, so a reader can follow how it was built.

## The fastest workflow

1. Put photos and rough notes in `inbox/<slug>/` (or attach them in a chat with Claude).
2. Ask Claude to write it up as a project page or a build-log post.
3. Claude opens a pull request; Vercel builds a preview link.
4. Read it on your phone, ask for changes, merge.

Lines starting with `# REVIEW:` (or `{/* REVIEW: */}` in the body) are questions for you.
They never show on the site.
