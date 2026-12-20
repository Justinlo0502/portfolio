# Healfy

> Mirrors the live page /projects/healfy. Edit anything here, then ask Claude to run `/update-asset-content-all`. Photos are markers (Figure 1, Figure 2...), not pictures.

**Deck:** My lifting program, my runs, my recovery and my weight, finally on one page. With Claude as the coach.

**Summary:** A single-athlete training dashboard. It pulls my lifting from Hevy, runs from Strava, recovery from Garmin and body weight from Renpho, compares each session with the plan, and lets Claude Code read it all to brief workouts and push next week's loads back to Hevy.

**Details**
- Date: September 2026
- Status: in progress
- Context: Personal
- Tools: Next.js, TypeScript, Prisma, Postgres, Vercel, MCP, Claude Code
- Cover: healfy-icon-dark-512.png
- Facts:
  - Data: Hevy, Strava (OAuth + webhooks), Garmin Connect, Renpho
  - Metrics: HR zones, training load (ACWR), aerobic efficiency, HR drift, estimated 1RM
  - Coach: Claude Code over an MCP server, no API key
  - Sync: Webhooks plus nightly Vercel cron jobs
- Links:
  - Source code: https://github.com/Justinlo0502/healfy

---

AI for athletes is here. Personal fitness is something I've always had a great passion for but limited knowledge of. I never really knew how to write a program or how to progress, so all I could do was go to the gym and hope for the best... It doesn't take a personal trainer to see that this is not a great way to progress.

AI is here, and this is one of the first few AI engineering projects I've done, understanding how to use AI effectively is something so important now. This was built mainly with agentic skills, and I've included those skills in the repo under `.claude/skills`. I had zero prior experience in full-stack engineering, and using agentic tools I built this from absolute scratch. The skill on display is knowing what to build, breaking it into pieces an agent can do, setting the rules it has to follow, and checking what it hands back.

> **TODO(Justin):** one or two sentences in your voice on your starting point, so "no prior experience" has a face: what you had built or studied before Healfy, and roughly how long this took from first prompt to a page you use every week. (For reference, the repo's git history runs from 15 August 2026, first working app 22 September, simplification 4 December.)

Strava knows my runs, Garmin knows my sleep and recovery, Hevy knows my lifts and my smart scale knows my weight. None of them talk to each other, and none of them can tell me whether this week's training actually matched the plan. Healfy is the one page that does.

> **TODO(Justin):** screenshots carry this page. The Today page, a program week with planned vs done, and a lift's e1RM chart would be ideal (crop out anything you'd rather keep private). Drop them in assets/projects/healfy/.

## What's on it

- **Today.** The next session in the program with its loads, recovery from Garmin, the last seven days, body weight, and recent lifts and runs together.
- **Program.** The current training block week by week. Each logged session sits next to what was planned, set by set, with a check mark once it's done.
- **Lifts.** One card per main lift: best set, estimated 1RM (Epley) and the trend.
- **Runs.** Pace and heart-rate streams from Strava, time in each HR zone, and heart-rate drift over the run.
- **Body.** Weight and body composition from the Renpho scale.

## The plumbing

It's a Next.js app on Vercel with Prisma and Postgres. Each source has its own sync: Strava through its official OAuth and a webhook, so a run shows up seconds after I finish it; Garmin through the community `garmin-connect` client (only an encrypted session token is stored, never my password); Hevy through its API and Renpho by logging in the way its app does. Four Vercel cron jobs re-sync everything every night in case a webhook gets missed.

All the training-science maths lives in one pure module with no I/O: LTHR-based heart-rate zones (five zones off lactate-threshold heart rate), a heart-rate-based training load, the acute-to-chronic workload ratio, aerobic efficiency, HR drift and grade-adjusted pace. The workload ratio is the last 7 days of load against the last 28, read as low under 0.8, optimal up to 1.3, high up to 1.5 and danger above that. That makes it easy to test, and it encodes a few opinions. Zone breakdowns only show for things like runs, rides and the paddling erg, because heart rate while steering a dragon boat says nothing about how hard I was working. Estimated 1RM uses the Epley formula and ignores sets above 10 reps, since they are too unreliable to estimate a max from.

The lifting side is worked out when a page is read, not when data is synced. A Hevy workout counts as a program session because its title carries a prefix (`RU W3 Mon`), and that title is the join key between what Hevy logged and what the program planned. Each session is graded against the plan as it stood that day, which is frozen: the push script never touches past routines, so revising the program later cannot rewrite history. A session is `hit`, `short`, `exceeded` or `not-done`, and dropped and added exercises are paired up by muscle group so a swap reads as a swap.

The program itself, its weekly briefings and a change log are plain TypeScript data files rather than database rows. That gives me type checking and a git history of every training decision, at the cost of needing a deploy to publish a change.

## The coach is Claude, and it costs nothing extra

The first version had an AI coach chat built into the site, calling the Claude API. I've since ripped it out (a commit that deleted about 1,900 lines and added about 440). The model now runs in one place only, Claude Code on my machine, where I'm already present and where it can edit files, run a type check and push to Hevy, which a chat box on a website can't do. The deployed app has no LLM call, no API key and no per-message bill. The coach's data functions were the clean part, so I kept them (renamed `data-tools.ts`) and an MCP server now serves them to Claude Code instead.

The rule behind the whole design is short: deterministic scripts do the fetching, the arithmetic and the pushing; Claude does the judgement; I gate the decisions.

On top of that sits a skill called `healfy-update`. After a workout I type "update:" with how it felt, and it runs a loop:

1. A script syncs Hevy and prints a report for each new session: plan versus done for every exercise, estimated 1RM, my own set notes, swaps, the loads the rules propose next, and expected versus actual 1RM.
2. Claude writes a short briefing for the session (ahead, on plan, mixed or behind) from that report.
3. It revises the loads and cues for the remaining weeks, starting from the proposed loads and applying the written rules and any note of mine.
4. It adds an entry to the program's change log.
5. A type check and a dry run of the push must pass, then the updated routines go back to Hevy.
6. Hevy's API cannot delete routines, so a last script lists the stale ones and I delete them by hand in the app.

It has one hard rule: everything comes from real logs. If a set wasn't logged, it says so instead of guessing.

## Fitness programming

The program lives in the repo as code, as ladders of sets, reps and loads per lift per week. The current block is a seven-week "Regressive Underload" block starting 16 November 2026, with week 7 as a test week and five training days. Bench, squat, deadlift and weighted pull-ups each have their own ladder, and the weekly update revises the future weeks of those ladders from what I actually lifted.

Claude is not trusted to invent a program. Early on it improvised a plan that followed nothing published, and I rejected it; the next block started with research and a proposal I reviewed before anything was built. The progression rules now come from named, published program logic: for example the Monday bench is held at 4x8 and goes up 5 lb only after a clean week, and weighted pull-ups use double progression (add 2.5 lb only once every set reaches the top of the rep range). The same rules are shown on the site's Rules panel, so I and the agent read the same text, and if they ever disagree that is a visible bug rather than a silent one. Claude's job is the judgement the rules can't make on their own: when a note about pain or a bad day outranks the arithmetic, how a swapped exercise should be treated, and what the briefing should say.

## The MCP server

The MCP server is a small stdio process in the repo (`mcp-server/`), built on the official MCP TypeScript SDK. Claude Code finds it through a `.mcp.json` file in the project, so opening the folder is the whole setup. It exposes five tools: recent activities, one activity's detail with its time in each HR zone, the current training-load status (acute-to-chronic ratio with a plain-English read), recent recovery signals from Garmin, and a tool that triggers a fresh Garmin sync. Each tool has a zod input schema and a description written for the model, and every one is a thin wrapper over a single `executeTool()` function, so the schema lives in one place and the logic in another. Four of the five only read my own database; the Garmin sync is the one tool that writes, and it only refreshes my own recovery data. The server has no login of its own: it trusts the local stdio connection and is single-user by design, which is fine for a process that only runs on my machine and would not be for anything hosted. Hevy is not behind MCP at all; the lifting side goes through the scripts in the update loop.

## How the agent is kept honest

Letting an agent change a training plan that I then lift is only safe with guardrails, and most of the work in `healfy-update` is those guardrails:

- **Grounded in logs.** Every briefing is built from what Hevy recorded. The skill says in so many words that it must never invent sets, notes or numbers, and to report what was not logged.
- **Rules in writing.** The progression rules (when a lift goes up by 5 lb, when it repeats, when a skipped session must not advance the ladder) are spelled out in the skill file, not left to the model's judgement, and a safety rule outranks the arithmetic: a note about pain or a bad day wins.
- **Human in the loop where it matters.** Swapping a main lift is never automatic; the skill has to ask me. Smaller changes follow a table of when to act and when to only mention it.
- **Scoped and reversible.** The skill is only allowed to run four commands: the report script, the cleanup lister, the push script and the type check. Past weeks are never rewritten, the push script has a dry run and resume flags (Hevy rate-limited a 25-routine push once, so a rerun only sends what changed), and it only touches sessions dated today or later.
- **Checked.** The change gets a TypeScript check and a dry run before it is pushed, and there is a Playwright end-to-end suite that checks the planned-versus-done view at desktop, phone and 360 px widths.
- **Every failure becomes a rule.** When Claude got something wrong, the fix was never "be more careful"; it was a written rule in a place every future session reads. The ones that taught me the most:
  - After a database switch a re-seed filled the site with mock runs. The seed now creates only the login, and "do not seed, insert or fake data" is in every brief I give a subagent.
  - Hevy logs a failed single as a completed rep, which made an estimated max look like 232.5 lb against a real 210 to 215. Claude cannot reason its way to a fact the data can't represent, so it now asks me before treating a top single as a PR.
  - Claude invented its own bench and pull-up progression, then kept correcting it week by week. I challenged it, it agreed the scheme came from no program, and the rules were rewritten to published logic.
  - A subagent reported its UI checklist all green while a pill broke mid-word at 360 px. The orchestrating session looked at the screenshots instead of trusting the report, and the missing check became a 360 px Playwright project.

## What building it with agents taught me

The repo is set up for agents to work in: an `AGENTS.md` and `CLAUDE.md` tell any agent which framework version it is dealing with, project skills carry the repeatable jobs (`healfy-update` for the weekly loop, and a `block-diagram` skill that regenerates the architecture diagram in `docs/diagrams` from a spec instead of hand-writing draw.io XML), and Prisma's own agent skills are installed for the database work. My job was the part an agent can't do for you: choosing the architecture (a Postgres database as the single source of truth, a pure maths module, one thin tool layer), deciding what the model may and may not do, replacing a built-in chat that cost money per message with an MCP server that costs nothing, and verifying the output against real data instead of trusting it.

For bigger jobs I delegate. In one session I told Claude it was the orchestrator and had it run three rounds of cheaper Sonnet subagents on the program page's session cards, each with a written brief and a pass/fail checklist. After every round it read the diff and screenshots, fixed what it found and committed before the next. The measured result was a card that went from 1,307 px to 645 px tall on desktop, and the Playwright suite grew from 3 to 15 tests. The rules for this are simple: a subagent's report is evidence, not approval; subagents never commit; and anything that writes to an outside system gets a dry run first.

Another example of the leverage: rolling over to a new training block (research, a proposal I reviewed, archiving the old block, writing 25 Hevy routines, updating the site and pushing) took 23 minutes, because the skill and the push script already existed.

> **REVIEW:** The "every failure becomes a rule" bullets, the orchestrator story and the 23-minute rollover come from `docs/agentic/lessons-learned.md`, `orchestration.md` and `timeline.md` in your Healfy repo, which are written in your first person. Check each is accurate before it goes live, since they say what you did and caught. Also, the docs say 17 of 23 commits carry a Claude co-author trailer; I left that figure out, add it if you want it.

> **REVIEW:** I read your note as wanting AI-engineering hiring signals in the technical descriptions. I wrote them from the repo (tool design, grounding, guardrails, human approval, cost, verification) and did not browse job postings, so check that this is the emphasis you want and name any specific roles or keywords to match.

## What's next

I'm still working on this very frequently, updating the program as I go as well as the user experience. I'm looking to add Strava connectivity to share these workouts as well as dragon boat specific programming as well!
