---
name: update-claude-content
description: For one asset block (or a few), have a Sonnet content-drafter subagent read the block's CLAUDE.md (Justin's drafts, instructions, sources like a repo or report) and write it into content.md, then a Sonnet page-syncer puts content.md on the website. Use when Justin runs /update-claude-content <slug>, says he wrote in a block's CLAUDE.md, or asks to "write up healfy from my notes".
argument-hint: "<slug> [slug ...]"
---

# update-claude-content

`CLAUDE.md` → `content.md` → website, for the blocks named. You orchestrate;
Sonnet subagents do the writing. Conventions:
[.claude/block-sync/content-format.md](../../block-sync/content-format.md).

## 1. Resolve the blocks

Arguments are slugs (`healfy`) or folders (`assets/projects/healfy`). The page
for each block is in the table in
[update-asset-content-all](../update-asset-content-all/SKILL.md#1-list-the-blocks).

- No argument: take the blocks whose `CLAUDE.md` (or other `.md` draft) has
  uncommitted changes or changed after their `content.md`. If none, ask Justin
  which block.
- A slug in two sections: ask which.
- Sub-blocks travel with their parent block.

**Is Justin still writing?** If the block's `CLAUDE.md` or `content.md` was
modified in the last 10 minutes (`ls -la --time-style=+%H:%M` vs `date`), or
ends mid-sentence, ask whether he's done before spawning anything: the drafter
rewrites both files and would clobber an editor that's still open.

## 2. Draft content.md

For each block, in **one message, all in parallel**, call the Agent tool:

- `subagent_type: "content-drafter"`, `model: "sonnet"`
- `description`: `Draft <slug> content`
- `prompt`: block folder, page file, sub-block folders, and anything Justin said
  in chat about this block (quote him). Example:
  `Block: assets/projects/healfy/. Page: src/content/projects/healfy/index.mdx. Follow your instructions.`

## 3. Put it on the website

When a drafter reports back, spawn a syncer for the same block (parallel across
blocks):

- `subagent_type: "page-syncer"`, `model: "sonnet"`, `description`: `Sync <slug> page`
- `prompt`: same block, sub-blocks and page file, plus:
  `content.md was just rewritten from CLAUDE.md by the content-drafter; treat it as the source of truth.`

Skip the syncer for a block whose drafter changed nothing.

If either agent type is not available (agents load when a session starts), use
`subagent_type: "general-purpose"`, `model: "sonnet"`, and start the prompt
with `Read .claude/agents/<content-drafter|page-syncer>.md and follow it exactly (ignore its frontmatter).`

## 4. Build and check

1. `npm run build` (`OFFLINE_FONTS=1 npm run build` without network). It must
   pass with no `[Figure] no photo at ...` warning.
2. Look at each changed page at 390px and 1440px if figures were added or moved.
3. Read the new content.md yourself once: Justin's own sentences must still be
   his, and nothing personal may be invented. Fix anything off before reporting.

## 5. Report

Per block: what went from CLAUDE.md into the page (and from which source), what
was removed from CLAUDE.md, and the open `TODO(Justin)` / `REVIEW` items he
should answer in content.md. Don't commit unless asked.
