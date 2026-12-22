# Skills and tools

[Back to the overview](README.md)

A **skill** is a written guide Claude reads before a kind of job. An **agent** is a helper Claude hands a job to.
To run a skill, type `/` and its name in Claude Code. Claude may also pick one up when the job matches.
Sources come from [SOURCES.md](../.claude/skills/SOURCES.md). A dash means no link is recorded there.

## Justin's content skills

| Name | What it does | Here | Source |
|---|---|---|---|
| [`/update-claude-content`](../.claude/skills/update-claude-content/SKILL.md) `<page>` | Turns rough notes into page words, then puts them on the page. | The notes-to-page pipeline. | written for this site |
| [`/update-asset-content-all`](../.claude/skills/update-asset-content-all/SKILL.md) | Puts every edited `content.md` on the site. | Keeps `content.md` and pages matching. | written for this site |
| [`content-drafter`](../.claude/agents/content-drafter.md) (agent) | Writes `content.md` from the notes. | Run by `/update-claude-content`. | written for this site |
| [`page-syncer`](../.claude/agents/page-syncer.md) (agent) | Copies `content.md` into one page. | Run by both skills above. | written for this site |

Their shared formats are in [.claude/block-sync/](../.claude/block-sync/content-format.md).

## Design taste

| Name | What it does | Here | Source |
|---|---|---|---|
| `/frontend-design` | Pushes for a distinct look instead of a template. | [DESIGN.md](../DESIGN.md) names it for checking work. | - |
| `/impeccable` | Designs, critiques and polishes screens. | DESIGN.md asks for its critique on big changes. | - |
| `/ui-ux-pro-max` | A searchable library of styles, palettes, fonts and usability rules. | On hand for design questions. | [repo](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |
| `/emil-design-eng` | Taste for small details of motion and interaction. | On hand for polish. | [repo](https://github.com/emilkowalski/skills) |
| `/extract-design` | Reads the colours and fonts off another website. | For studying inspiration sites. | [repo](https://github.com/Manavarya09/design-extract) |

## Motion

These are GSAP's own guides. DESIGN.md names the set for checking work.

| Name | What it does | Source |
|---|---|---|
| `/gsap-core` | The basics: moving things, easing, reduced motion. | - |
| `/gsap-timeline` | Playing animations in sequence. | - |
| `/gsap-scrolltrigger` | Tying animation to scrolling. | - |
| `/gsap-plugins` | Add-ons such as splitting titles into lines. | - |
| `/gsap-performance` | Keeping animation smooth. | - |
| `/gsap-utils` | Small maths helpers. | - |
| `/gsap-frameworks` | GSAP inside Vue or Svelte. This site uses neither. | - |

## Checking

| Name | What it does | Here | Source |
|---|---|---|---|
| `/web-design-guidelines` | Reviews screens against a web usability checklist. | On hand for reviews. | [repo](https://github.com/vercel-labs/agent-skills) |

## Main tools

| Tool | Why it is here |
|---|---|
| Astro | Builds the site into plain, fast pages. |
| MDX | Plain writing with photo and video tags mixed in. |
| GSAP | Scroll and page animation. |
| Lenis | Smooth scrolling. |
| three.js | The turnable 3D circuit boards. |
| Canvas and WebGL | Hand-drawn background scenes and signal traces. |
| Web Audio | Click sounds made in code. |
| KiCad scripts ([scripts/kicad/](../scripts/kicad/)) | Turn real board files into drawings and 3D models. |
| Vercel | Builds, previews and serves the site. |
| GitHub Actions | Converts iPhone photos to JPG. |
| Claude Code | The assistant that edits the repo when asked. |
