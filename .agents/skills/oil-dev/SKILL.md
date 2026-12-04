---
name: oil-dev
description: Read-only codebase mapping, L1-L3 planning, git-bisect debugging, diff review, and repo governance auditing. Use when exploring modules, planning refactors, fixing unknown bugs, reviewing diffs, or auditing links and branches; do not use for single-line edits or web research.
license: MIT
---

# Structured Software Engineering Workflow

Run deterministic repository inspection before planning, match planning depth to change risk, fix defects at their source, verify diffs against scope and size guardrails, and keep governance aligned.

## 1. Explore before editing

Before changing unfamiliar modules or planning multi-file work, run a read-only map first:

```bash
node .agents/skills/oil-dev/scripts/repo-map.mjs [path] [--json]
```

Choose exploration depth by scope:
- **Quick**: inspect `repo-map.mjs` output and the direct target files.
- **Medium**: trace callers, public interfaces in `.ai/01-architecture.md`, and existing tests.
- **Thorough**: map full data flow across module boundaries and CI test entrypoints before designing.

## 2. Plan proportionally (L1 / L2 / L3)

Scale planning rigor to impact instead of writing heavy specifications for tiny fixes:
- **L1 (localized, under 3 files, single module)**: list target files, interface impact, and exact verification command.
- **L2 (cross-module feature or API addition)**: summarize module boundaries, error paths, test plan, and allowed file scope (`--allow`).
- **L3 (architectural, schema, or security boundary change)**: record an ADR in `.ai/04-decisions.md`, run a clean-context plan critique, and define explicit `do-not-edit` boundaries before editing.

Enforce a **300-line recommended module ceiling** (`500` lines hard cap) and throttle heavy full-project rebuilds during iterative edits. See [workflows-and-simplify.md](references/workflows-and-simplify.md).

## 3. Fix bugs at the root cause

When debugging unexpected behavior or failing tests:
1. Reproduce deterministically with a concrete command or failing test first.
2. Isolate the root cause using backward dataflow tracing or detached-worktree `git bisect` (see [workflows-and-simplify.md](references/workflows-and-simplify.md)).
3. Fix the source of bad data or broken state rather than patching downstream callers.
4. Sweep up to 5 sibling call sites sharing the exact same root cause in one pass, then add a regression test (`test-driven-development`).

## 4. Review diffs and simplify

Before committing or declaring completion on multi-file work, run the deterministic diff collector:

```bash
node .agents/skills/oil-dev/scripts/review-helper.mjs [--base <ref>] [--staged] [--allow "<glob1,glob2>"] [--json]
```

Then complete the 5-dimension review and post-change **Simplify** pass in [workflows-and-simplify.md](references/workflows-and-simplify.md) (shared helpers use [scripts/shared.mjs](scripts/shared.mjs)). Pair with `differential-review` and `sharp-edges` whenever touching authentication, cryptography, untrusted inputs, or dependencies.

## 5. Audit governance and branch board

Periodically or before release, verify Markdown links, documentation freshness, CI test coverage, `AGENTS.md` size, and worktree/branch merge status:

```bash
node .agents/skills/oil-dev/scripts/audit-repo.mjs [path] [--board] [--json]
```
