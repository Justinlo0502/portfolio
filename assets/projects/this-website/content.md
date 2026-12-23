# This Website

> Mirrors the live page /projects/this-website. Edit anything here, then
> ask Claude to run `/update-asset-content-all`. Photos are markers
> (Figure 1, Figure 2...), not pictures.

**Deck:** You're standing in it.

**Summary:** The site you are reading, drawn from a folder of photos and notes to the page on your screen. No database, no server code, and one human on the merge button.

**Details**
- Date: December 2026
- Status: in-progress
- Context: Personal
- Role:
- Tools: Astro, MDX, GSAP, Lenis, GitHub Actions, Vercel, Claude Code
- Cover: this-website-icon-640.png: The site's icon for itself: a browser window with a signal trace in it
- Facts:
  - Built with: Astro and MDX, GSAP for the moving parts
  - Hosting: Vercel, straight from GitHub
  - Database: none
  - Server code: none
  - Helper: Claude Code
  - Drawn from: src/data/diagrams
- Links:
  - Source code: https://github.com/Justinlo0502/portfolio
  - How it works, in the docs: https://github.com/Justinlo0502/portfolio/tree/main/docs

---

This is a portfolio that also counts as a project. It was built largely with Claude Code. Below is how it works, from the whole loop down to the small parts.

> **TODO(Justin):** why you built this site. What did you want it to do that a resume or a template could not?

## The whole loop

A change starts with an edit or a request, and ends on a stranger's phone. Point at a block, or tap it, to see what it does.

> **Diagram** · `system`: The whole loop. Merging is the one step only a person does.

## From rough notes to a page

Each page has a folder for photos and notes. Two helpers turn the notes into plain words, then into the page.

> **Diagram** · `words`: Notes go in one end, a page comes out the other.

> **TODO(Justin):** what it was like to work this way. What did you hand to Claude, and what did you insist on doing yourself?

## Inside the build

Every push gets built from scratch. Pages are checked, photos are resized, and out comes a pile of plain HTML files.

> **Diagram** · `build`: If a step fails, the last good version stays up.

> **TODO(Justin):** what broke along the way, and how you found out.

## On your screen

The page arrives first and the moving parts follow. The heavier ones wait until they are needed.

> **Diagram** · `browser`: Words first, motion second.

## The skills

A skill is a written guide that Claude reads before a certain kind of job. Think of it as the sticky note on the lab equipment, but one that gets read.

> **Diagram** · `skills`: Which guide gets picked up for which job.

- **Writing the pages:** `update-claude-content`, `update-asset-content-all`, and their two helpers, `content-drafter` and `page-syncer`
- **Design taste:** `frontend-design`, `impeccable`, `ui-ux-pro-max`, `emil-design-eng`, `extract-design`
- **Motion:** `gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-performance`, `gsap-utils`, `gsap-frameworks`
- **Checking:** `web-design-guidelines`

What each one does is in the [skills page of the docs](https://github.com/Justinlo0502/portfolio/blob/main/docs/4-skills.md).

> **TODO(Justin):** what you learned, and what you would do differently next time.
