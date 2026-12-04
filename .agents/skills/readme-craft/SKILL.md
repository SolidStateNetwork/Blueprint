---
name: readme-craft
description: Structure, write, and update technical GitHub README.md documentation by repository archetype. Use when creating, redesigning, or syncing README.md or README.*.md files; do not use for inline code comments, changelogs, or .ai memory bank files.
license: MIT
---

# GitHub README Documentation Craft

Write accurate, scannable, and verifiable `README.md` documentation tailored to the repository archetype. Put concrete examples and proof before exhaustive prose, and keep every claim grounded in repository files.

## 1. Verify repository facts first

Before drafting or editing any README section, inspect:
- Manifests (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, or equivalent) for exact package names, version/runtime prerequisites, scripts, and license.
- CLI flags and configuration files (`--help` output, `.mcp.json`, `opencode.json`, workflows under `.github/workflows/`).
- Top-level directory structure so architecture diagrams and file trees match tracked paths.

Never invent benchmarks, user metrics, compatibility badges, CLI flags, or unverified features. Pair prose checks with `antislop-copywriting` when installed.

## 2. Section blueprint by repository archetype

Choose the order matching what visitors evaluate first:
- **Library / SDK:** Title + concise summary -> Install -> Minimal working code example -> Key API/exports table -> Configuration/limits -> License.
- **CLI / Developer Tool:** Title + badges (max 3–4 functional: CI, runtime, license, platform) -> Quickstart command -> Supported flags/commands table -> Architecture/Mermaid workflow -> Prerequisites & security boundaries -> License.
- **Application / Project Template:** Title + value summary -> Quickstart (`init` / first run) -> System overview (`flowchart LR` / screenshot) -> Supported tools/integrations table -> Project layout tree -> Development & verification commands.

## 3. Clarity and Anti-Slop formatting rules

- **Inline sync vs. full redesign:** When updating documentation after a code or CLI change, sync affected sections directly without blocking on interactive setup questions. Reserve full restructuring for explicit README redesign requests.
- **Sentence-case headings and tables:** Use clear action or noun headings (`## Quickstart`, `## CLI commands`), short bullet lists, and Markdown tables instead of dense paragraphs.
- **Plain active English:** Cut marketing filler and cliché hype words (e.g., *seamless*, *revolutionary*, *supercharge*, *effortless*). State exact behavior and measurable defaults instead.
- **Code fence hygiene:** Specify exact language tags (`bash`, `json`, `text`, `mermaid`), avoid horizontal scroll bloat (`<88` columns where practical), and verify every relative Markdown link resolves cleanly (`node verify-governance.mjs`).

## 4. Optional `@2x` visual showcase cards

When the user explicitly requests release graphics or visual README cards, generate crisp `@2x` PNG cards with `.agents/skills/oil-visual-audit/scripts/visual-audit.mjs --showcase <spec.json>` (see [showcase-spec.md](../oil-visual-audit/references/showcase-spec.md)) or clean minimal inline Mermaid (`flowchart LR` / `flowchart TD`).

## 5. Security, privacy, and boundaries

- Exclude private host paths, internal tokens, staging URLs, raw transcript dumps, and untracked secret patterns from `README.md`.
- Ensure all `README.md` assets and relative links use forward slashes (`/`) and pass `node verify-governance.mjs` and `.agents/skills/oil-dev/scripts/audit-repo.mjs --strict`.
- Never commit or push `README.md` changes without explicit confirmation when working in review/ship workflows.
