---
name: oil-dev
description: Read-only repo mapping, L0 discovery and proportional L1-L3 planning, TDD, root-cause debugging, diff review, and governance verification. Use when clarifying ambiguous features, planning refactors, adding features or tests, fixing bugs, or auditing links and branches; do not use for single-line typos or web research.
license: MIT
---

# Structured Software Engineering Workflow

Run deterministic repository inspection before planning, match rigor to change risk, enforce test-first root-cause engineering, verify diffs against scope guardrails, and gate completion on fresh evidence.

## 1. Explore before editing

Before changing unfamiliar modules or planning multi-file work, run a read-only map first:

```bash
node .agents/skills/oil-dev/scripts/repo-map.mjs [path] [--json]
```

Scale depth to risk: **Quick** (`repo-map.mjs` + target files), **Medium** (callers, `.ai/01-architecture.md` contracts, existing tests), or **Thorough** (full cross-module data flow and CI checks).

## 2. Clarify and plan proportionally (L0 / L1 / L2 / L3)

- **L0 (ambiguous or open-ended discovery)**: when requirements, constraints, or module boundaries are underspecified, inspect repo context first, ask 1–3 focused clarifying questions, and compare 2–3 concrete approaches with trade-offs and a recommended default. Once aligned in an initialized target project, record the chosen direction in `.ai/04-decisions.md` before coding (keep `.ai/` untouched in raw `Blueprint`, and skip `L0` when requirements are already unambiguous).
- **L1 (localized, under 3 files, single module)**: list target files, interface impact, and exact verification command.
- **L2 (cross-module feature or API addition)**: summarize module boundaries, error paths, test plan, and allowed file scope (`--allow`).
- **L3 (architectural, schema, or security boundary change)**: record an ADR in `.ai/04-decisions.md`, critique the plan against `.ai/02-blackbox-rules.md`, and lock `do-not-edit` boundaries before editing.

Enforce a **300-line recommended module ceiling** (`500` lines hard cap) and throttle full-project rebuilds during iterative edits. See [workflows-and-simplify.md](references/workflows-and-simplify.md).

## 3. Test-driven implementation and root-cause debugging

1. **Test-Driven Implementation (`Red -> Green -> Refactor`):** Write or extend a focused automated test before production edits, confirm it fails for the expected behavior gap, write minimal code to make it pass, then refactor cleanly.
2. **Root-Cause Debugging:** Reproduce deterministically first, trace invalid state backward to its origin (or run detached-worktree `git bisect` per [workflows-and-simplify.md](references/workflows-and-simplify.md)), fix the source rather than patching downstream callers, and sweep up to 5 identical sibling sites.
3. **Architectural Stop-Loss:** If two independent fix attempts fail, stop patching and re-examine architecture and interface assumptions with the user before writing a third fix.

## 4. Review diffs, simplify, and verify fresh

Before committing or claiming completion, run the deterministic diff review and fresh verification checks in the current session:

```bash
node .agents/skills/oil-dev/scripts/review-helper.mjs [--base <ref>] [--staged] [--allow "<glob1,glob2>"] [--json]
```

Then run `node verify-governance.mjs` and the project test suite (`node --test tests/*.test.mjs` or configured runner), inspect full exit codes and output, and complete the 5-dimension review + **Simplify** pass in [workflows-and-simplify.md](references/workflows-and-simplify.md) (helpers in [scripts/shared.mjs](scripts/shared.mjs)). Never claim tests or checks pass from memory or prior runs.

## 5. Audit governance and branch board

Periodically or before release, check Markdown links, documentation freshness, CI test coverage, `AGENTS.md` byte budget, and worktree/branch merge status:

```bash
node .agents/skills/oil-dev/scripts/audit-repo.mjs [path] [--board] [--strict] [--json]
```

## 6. Security, privacy, and boundaries

- Keep exploration strictly read-only until scope and module boundaries are clear; respect `do-not-edit` and `high-risk` globs from `AGENTS.md` `## Dev profile`.
- Pair auth, crypto, untrusted input, or dependency changes with `sharp-edges`, `differential-review`, `variant-analysis`, and `fp-check` (or `supply-chain-risk-auditor`) when installed.
- Never print secrets, bypass failing tests, or suppress linter/type checks to force a green build.
