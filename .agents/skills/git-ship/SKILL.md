---
name: git-ship
description: End-to-end Git shipping workflow for pre-push verification, rebase onto main, PR creation, bounded CI polling, squash merge, and cleanup. Use when asked to ship a branch or merge a PR; do not use for local-only edits or without explicit authorization to push or merge.
license: MIT
---

# Git Ship Workflow

Land verified local changes cleanly onto `main` without bypassing governance checks, risking merge conflicts, or hanging indefinitely on CI polling. Never commit, push, or merge without explicit user confirmation.

## 1. Pre-flight verification

Before committing or pushing, verify repository health and tests:

```bash
node verify-governance.mjs
```

Also run the project's full test and lint commands defined in `AGENTS.md` and stage only intended files (`git status --short`). Ensure you are on a feature branch rather than committing directly to protected `main` (create one with `git switch -c feat/<short-slug>` if needed).

## 2. Rebase and push safely

Fetch the latest base branch, rebase cleanly, and push your feature branch:

```bash
git fetch origin main
git rebase origin/main
git push -u origin HEAD
```

If rebase reports conflicts, resolve every conflict marker, re-run `node verify-governance.mjs` and tests, then run `git rebase --continue` and push with `git push --force-with-lease`.

## 3. Create PR, poll checks, and merge

Create the pull request with `gh pr create --fill` (or explicit `--title` / `--body`), then hand off CI polling and squash-merge verification to [scripts/wait-and-merge.mjs](scripts/wait-and-merge.mjs) instead of running an unbounded `gh pr checks --watch`:

```bash
node .agents/skills/git-ship/scripts/wait-and-merge.mjs --pr <number> --timeout 900 --interval 15
```

Useful options:
- `--no-merge`: wait until all required checks pass without merging.
- `--dry-run`: validate mergeability, review decision, and check status read-only.
- `--strategy <squash|merge|rebase>`: override the default `squash` merge strategy.
- `--repo <owner/name>`: target a specific GitHub repository explicitly.

### Exit codes

| Code | Meaning | Action |
| :---: | :--- | :--- |
| `0` | Merged (or checks green with `--no-merge` / `--dry-run`) | Proceed to local cleanup |
| `2` | PR closed without merge | Report state to user |
| `3` | Review or branch-protection external blocker | Report exact blocker reason |
| `4` | Merge conflict (`CONFLICTING` / `DIRTY`) | Rebase onto `origin/main` and push |
| `5` | Branch behind base (`BEHIND`) | Rebase onto `origin/main` and push |
| `6` | CI or preview check failed | Inspect failed check logs and fix |
| `7` | Polling timeout exceeded | Report pending checks to user |
| `8` | Merge command did not settle to `MERGED` | Inspect PR status manually |

## 4. Clean up local main

After exit code `0` confirms `MERGED`, switch back to `main` and remove the merged local branch:

**PowerShell:**
```powershell
git switch main; git pull --ff-only origin main; git branch -d <branch-name>
```

**Bash:**
```bash
git switch main && git pull --ff-only origin main && git branch -d <branch-name>
```
