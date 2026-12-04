# Claude Code Instructions

Follow all instructions, hard constraints, and post-task protocols in `AGENTS.md` and `.ai/` (`01-architecture.md` through `05-patterns.md`).

- Read `AGENTS.md` and `.ai/` before editing code; keep `.ai/` clean as placeholder shells in raw `Blueprint`, and populate them during `init` in target projects.
- Skills are synced to `.claude/skills/` by `node init-project.mjs` (even with `--skip-tools`).
- Never bypass `.ai/02-blackbox-rules.md`; in initialized target projects, update `.ai/03-roadmap.md` and `.ai/04-decisions.md` after completing a task.
