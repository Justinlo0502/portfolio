---
name: update-asset-content-all
description: Push every edited content.md in assets/ onto the live website. content.md is the source of truth for a page's words; this finds the blocks whose content.md differs from their page, spawns one Sonnet page-syncer subagent per page in parallel, builds once, and reports. Use when Justin runs /update-asset-content-all, says he edited content.md files, or asks to "sync the site with content.md".
argument-hint: "[slug ...] (optional: limit to these blocks)"
---

# update-asset-content-all

`content.md` → website, for every block. You orchestrate; Sonnet subagents do
the per-page work. Format and block conventions:
[.claude/block-sync/content-format.md](../../block-sync/content-format.md).

## 1. List the blocks

Every folder `assets/<section>/<slug>/` is a block (`aboutme/` too). Its page:

| Block | Page file |
|---|---|
| `assets/projects/<slug>/` | `src/content/projects/<slug>/index.mdx` |
| `assets/teams/<slug>/` | `src/content/teams/<slug>/index.mdx` |
| `assets/outside/<slug>/` | `src/content/outside/<slug>/index.mdx` |
| `assets/work/<slug>/` | `src/content/experience/<slug>.mdx` |
| `assets/teams/hpvdt/nexus/<folder>/` | `src/content/boards/<board>.mdx` (its own page; `rollover` → `roll-over`, `speedCadence` → `speed-cadence`, `power` → `power-meter`, `heartRate` → `heart-rate`) |

`assets/aboutme/content.md` is the About photo's caption, read directly by
`about.astro`. It is not a mirror: never rewrite it and never spawn for it.

Each HPVDT board folder is its own block with its own page and syncer.

Skip blocks that have no page file and no `content.md`. If arguments name
slugs, keep only those.

## 2. Find the ones that need work

Per page, it needs a syncer if any of these hold:

- a `content.md` has uncommitted changes (`git status --short -- <folder>`);
- a `content.md` was committed after the page last changed
  (`git log -1 --format=%ct -- <file>`, compare);
- a `content.md` is not yet a mirror (empty, missing, a draft, or the old
  "Folded into the live page" banner); the syncer writes the first mirror.

Everything else is in sync: don't spawn for it. Note any block whose
`CLAUDE.md` changed since its `content.md`; that is
`/update-claude-content` territory, so mention it in the report instead of
acting on it.

## 3. Spawn the syncers

For each page that needs work, call the Agent tool in **one message, all in
parallel**:

- `subagent_type: "page-syncer"`, `model: "sonnet"`
- `description`: `Sync <slug> page`
- `prompt`: the block folder, sub-block folders, the page file, and any request
  Justin made for this block in chat. Example:
  `Block: assets/teams/hpvdt/nexus/motherboard/. Page: src/content/boards/motherboard.mdx. Follow your instructions.`

If the `page-syncer` agent type is not available (agents load when a session
starts), use `subagent_type: "general-purpose"`, `model: "sonnet"`, and start
the prompt with: `Read .claude/agents/page-syncer.md and follow it exactly (ignore its frontmatter).`

## 4. Build and check

When every syncer has reported:

1. `npm run build` (`OFFLINE_FONTS=1 npm run build` without network). It must
   pass, with no `[Figure] no photo at ...` warning.
2. If a syncer added, moved or resized figures, look at that page at 390px and
   1440px.
3. Spot-check one changed content.md against its page.

If the build fails, fix it yourself (you have the error and the diff); don't
respawn.

## 5. Report

One short table: block, what changed on the page, open notes or questions.
Then the blocks skipped as in sync, and any with pending CLAUDE.md changes
("run `/update-claude-content healfy`"). Don't commit unless asked; when
committing, each page goes in with its content.md.
