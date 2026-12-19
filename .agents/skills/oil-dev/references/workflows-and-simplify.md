# Engineering Workflows, Root-Cause Tactics & Simplify Pass

## 1. L0 discovery & L1 / L2 / L3 planning contract

Before `L1`–`L3` planning on underspecified requests, run a short **L0 discovery** pass (skip when requirements are already concrete):
- Read existing repo context first (`repo-map.mjs` plus relevant modules) before asking questions.
- Ask 1–3 high-leverage clarifying questions rather than long questionnaires.
- Present 2–3 concrete options with explicit blast-radius and maintenance trade-offs plus one recommended default.
- Persist the approved architectural choice in `.ai/04-decisions.md` in initialized target projects rather than scattering ad-hoc `docs/plans/` files.

For `L2` and `L3` work, lock a brief dispatch contract before modifying files:
- **Scope (`--allow`)**: explicit glob patterns of files permitted to change.
- **Protected paths (`do-not-edit`)**: files or directories requiring explicit user confirmation before modification.
- **Verification cadence**: fast per-module unit tests during inner iterations; full `node verify-governance.mjs` plus full test/lint suite once implementation settles.
- **Module size limit**: split modules approaching 300 lines into cohesive helpers instead of growing monoliths past 500 lines.

## 2. Root-cause debugging tactics

- **Detached-worktree `git bisect`**: isolate a regression without disturbing uncommitted local work:
  ```bash
  git worktree add --detach ../bisect-wt HEAD
  ```
  Run `git bisect start <bad> <good>` inside the temporary worktree, identify the offending commit, then remove it (`git worktree remove --force ../bisect-wt`).
- **Batch failure clustering**: when multiple tests fail at once, group errors by shared stack frame or fixture before touching code; fix the single shared cause first.
- **Systemic sweep (`<= 5` sites)**: after fixing the root cause, grep for identical vulnerable or buggy call patterns across up to 5 sibling sites; if more than 5 sites need changes, confirm scope with the user first.
- **Stop-loss rule**: if two independent fix hypotheses fail, step back and inspect architectural assumptions rather than guessing a third patch.

## 3. Five-dimension diff review & Simplify pass

Run `review-helper.mjs` first to inspect changed hunks, out-of-scope edits, `high-risk` / `do-not-edit` hits, and oversized files. Then audit across five dimensions:
1. **Correctness & contracts**: boundary validation, null/empty/error states, backward compatibility.
2. **Scope & blast radius**: every changed line maps to the requested task; no unintended edits.
3. **Test quality**: tests assert observable behavior on real inputs rather than mocking away what should be verified.
4. **Security & failure handling**: fail-closed defaults, no silent empty `catch` blocks, no leaked secrets.
5. **Simplify pass**:
   - Extract duplicated blocks into one parameterized helper.
   - Flatten deep nesting with early returns.
   - Remove dead parameters, unused imports, and trivial one-line pass-through wrappers.
   - Delete restating-the-obvious comments while keeping non-obvious invariant and why comments.

## 4. Optional `## Dev profile` keys in `AGENTS.md`

Repositories may add an optional `## Dev profile` section in `AGENTS.md` using backticked values:
- ``- `quick-test`: `npm test -- --run` ``
- ``- `full-test`: `npm run check` ``
- ``- `merge-gate`: `node verify-governance.mjs` ``
- ``- `high-risk`: `src/auth/**`, `src/payments/**` ``
- ``- `do-not-edit`: `.ai/02-blackbox-rules.md` ``
- ``- `heavy-build`: `dist/**`, `packages/core/**` ``
- ``- `file-limit`: `300` ``
