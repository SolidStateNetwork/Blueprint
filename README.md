# Blueprint

[![AI Governance & Integrity Check](https://github.com/SolidStateNetwork/Blueprint/actions/workflows/governance.yml/badge.svg)](https://github.com/SolidStateNetwork/Blueprint/actions/workflows/governance.yml)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)](init-project.mjs)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20macOS-blue)]()

Cross-platform project template that gives **OpenCode**, **Antigravity / Gemini CLI**, **Claude Code**, **Cursor**, **OpenAI Codex**, and **GitHub Copilot** one shared architecture memory bank (`.ai/`), four bundled zero-dependency English workflow skills, automated skill provisioning, and pre-commit governance checks without OS symlinks.

---

## Quickstart

1. Click **Use this template** > **Create a new repository** on GitHub and clone your new repo.
2. Open the project in your AI coding agent (**OpenCode**, **Antigravity**, **Claude Code**, or **Cursor**) and type in chat:

```text
init
```

*(Or pass your brief directly: `init: Build a Python FastAPI service with PostgreSQL and Redis`)*

### What `init` does automatically

1. Runs `node init-project.mjs` if `.env` or `.agents/skills/ux-md-generator/` are not set up yet.
2. Sets your repository folder name in `.ai/01-architecture.md` and installs the local `.git/hooks/pre-commit` check.
3. Mirrors the four bundled `.agents/skills/` packs into `.cursor/skills/` or `.claude/skills/` when present.
4. Interviews you (3 short questions) or uses your brief to populate `.ai/01-architecture.md`, `.ai/05-patterns.md`, and `.ai/03-roadmap.md`.
5. **If your project includes a UI or frontend:** sets up both the visual system (`DESIGN.md` v2 via `design-md-generator`, [getdesign.md](https://getdesign.md/), or [shadcn.io](https://www.shadcn.io/)) and the structural application skeleton (`UX.md` v1 via [`SolidStateNetwork/ux.md`](https://github.com/SolidStateNetwork/ux.md) `ux-md-generator`), paired with `oil-motion-effect` and `oil-visual-audit`.

---

## How it works

```mermaid
flowchart LR
  subgraph Entrypoints["Agent Entrypoints (Zero Symlinks)"]
    OC["opencode.json<br/>(OpenCode)"]
    GM["GEMINI.md<br/>(Antigravity / Gemini)"]
    CL["CLAUDE.md<br/>(Claude Code)"]
    CR[".cursor/rules/*.mdc<br/>(Cursor)"]
    CP[".github/copilot-instructions.md<br/>(GitHub Copilot)"]
  end

  AG["AGENTS.md<br/>(Single Source of Truth)"]

  subgraph Memory[".ai/ Memory Bank"]
    A1["01-architecture.md"]
    A2["02-blackbox-rules.md"]
    A3["03-roadmap.md"]
    A4["04-decisions.md"]
    A5["05-patterns.md"]
  end

  subgraph Guardrails["Bundled & Provisioned Guardrails"]
    BN["Bundled English Skills<br/>(oil-dev, git-ship,<br/>oil-motion-effect, oil-visual-audit)"]
    SK["Provisioned External Skills<br/>(Anti-Slop 7, Superpowers, Trail of Bits,<br/>Design-MD, UX-MD, Frontend, README)"]
    VG["verify-governance.mjs<br/>(Pre-Commit & GitHub Actions)"]
  end

  OC & GM & CL & CR & CP --> AG
  AG --> Memory
  AG --> Guardrails
```

---

## Supported AI agents

| Agent | Native Entrypoint | Loaded Context & MCP Config |
| :--- | :--- | :--- |
| **OpenCode** | `opencode.json` + `AGENTS.md` | Auto-loads `AGENTS.md`, `.ai/*.md`, Context7 & Task Master MCP |
| **Antigravity / Gemini CLI** | `GEMINI.md` (`@AGENTS.md`) | Imports `AGENTS.md` + enforces `.ai/01` through `05` |
| **Claude Code** | `CLAUDE.md` + `.mcp.json` | Points to `AGENTS.md`, `.ai/`, Context7 & Task Master MCP |
| **Cursor** | `.cursor/rules/core-governance.mdc` & `antislop.mdc` | Always-on rules for `.ai/`, `oil-dev`, `git-ship`, `README.md`, and Anti-Slop (`during` mode) |
| **OpenAI Codex** | `AGENTS.md` | Reads root `AGENTS.md` and `.agents/skills/` natively |
| **GitHub Copilot** | `.github/copilot-instructions.md` | Enforces `AGENTS.md` and `.ai/` memory sync |

---

## Bundled workflow skills (`.agents/skills/`, 100% English)

These four MIT-licensed Node.js ESM skills ship directly inside the repository with zero npm dependencies, derived and translated from [`oil-oil`](https://github.com/oil-oil) workflows (`oil-dev-skills`, `git-ship`, `oil-ui`, `oil-motion-effect`, `oil-showcase`, and `codex-team-mode`):

| Skill | Included Scripts & Assets | Purpose in Workflow |
| :--- | :--- | :--- |
| **`oil-dev`** | `repo-map.mjs`, `review-helper.mjs`, `audit-repo.mjs`, `workflows-and-simplify.md` | Read-only repo mapping, proportional `L1`–`L3` planning, `git bisect` root-cause debugging, diff-scope/size auditing (`--allow`), `Simplify` cleanup pass, Markdown link checks, and worktree/branch board |
| **`git-ship`** | `wait-and-merge.mjs` | Cross-platform branch prep, rebase onto `main`, PR creation, bounded CI + Vercel check polling, verified squash merge, and local branch cleanup |
| **`oil-motion-effect`** | `spring.mjs`, `motion-kit.js`, `patterns-and-stacks.md` | 16 anti-default motion rules, damped spring token solver across 10 web/mobile stacks, and reduced-motion-safe Web Animations helpers |
| **`oil-visual-audit`** | `chrome-cdp.mjs`, `visual-audit.mjs`, `showcase-spec.md` | Zero-Playwright headless Chrome/Chromium/Edge capture, DOM/overflow/WCAG-contrast auditing over CDP, and `@2x` product feature/changelog card rendering |

---

## Provisioned external skills and MCP tooling (`init-project.mjs`)

Running `node init-project.mjs` (or typing `init` in chat) installs external skills as real file copies (`--copy`, no Windows symlink issues) and initializes MCP servers:

| Tool / Skill Pack | Source | Purpose in Workflow |
| :--- | :--- | :--- |
| **Anti-Slop (7 Skills)** | `miqdadbadjuber/anti-slop` | Preconfigured in `during` mode to filter generic AI UI (`antislop-ui`), hype copy (`antislop-copywriting`), a11y gaps (`antislop-human`), broken mobile reflow (`antislop-layoutmobile`), banner comments (`antislop-code`), and pixel extraction (`antislop-pixel`) |
| **Superpowers Engineering** | `obra/superpowers` | `systematic-debugging` (root-cause first), `test-driven-development`, `verification-before-completion` |
| **Security Guardrails** | `trailofbits/skills` | `sharp-edges` (prevent API footguns & insecure defaults), `differential-review` (audit git diffs), `supply-chain-risk-auditor` (vet lockfile dependencies) |
| **Design-MD-Generator v2** | `jasonhnd/design-md-generator` | Generates or extracts 17-section `DESIGN.md` v2 visual token specifications (paired with [getdesign.md](https://getdesign.md/) & [shadcn.io](https://www.shadcn.io/)) |
| **UX-MD-Generator v1** | [`SolidStateNetwork/ux.md`](https://github.com/SolidStateNetwork/ux.md) | Generates, extracts, lints, diffs, and previews 12-section `UX.md` v1 structural specifications (app shell, route flows, 4-state view matrix, and breakpoint reflow) |
| **Frontend Design** | `anthropics/skills` | Official Anthropic skill (`frontend-design`) for studio-grade UI direction |
| **Beautify GitHub README** | `oil-oil/beautify-github-readme` | Automatically loaded whenever `README.md` is created or edited |
| **Context7 MCP** | `@upstash/context7-mcp` | Live, version-accurate official documentation for any language or library (no API key required) |
| **Claude Task Master** | `task-master-ai` | Persistent task breakdown and roadmap tracking via MCP (`.mcp.json` & `opencode.json`) |

### Optional runtime prerequisites

- **Core template & governance (`verify-governance.mjs`, `oil-dev`, `ux-md-generator`):** Node.js 20+ only.
- **Browser audit & motion (`oil-visual-audit`):** Node.js 22+ (built-in `WebSocket`) + locally installed Chrome, Chromium, or Microsoft Edge (`CHROME_PATH` supported).
- **PR shipping & security lockfile audits (`git-ship`, `trailofbits`):** authenticated GitHub CLI (`gh`), plus `uv` and Python 3.11+ for `supply-chain-risk-auditor`.
- **URL design extraction / pixel cloning (`design-md-generator`, `antislop-pixel`):** Playwright + Chromium (`npm install` inside the installed skill directory when running URL extraction).

### Security, privacy, and boundaries

- Keep credentials in `.env` (never commit `.env` or `.env.*`); `verify-governance.mjs` blocks tracked `.env` files, private keys, and provider API token patterns.
- `oil-dev` is read-only during exploration (`repo-map.mjs`) and respects `do-not-edit` / `high-risk` scopes in `review-helper.mjs`; `git-ship` never pushes or merges without explicit user confirmation.
- `oil-visual-audit` serves local files exclusively over `127.0.0.1` and excludes dotfiles from static serving.

---

## CLI commands

| Command | Description |
| :--- | :--- |
| `node init-project.mjs` | Initializes `.env`, Git pre-commit hook, external skills, bundled skill mirrors, and Task Master |
| `node init-project.mjs --update` | Refreshes all external skills (`anti-slop`, `superpowers`, `trailofbits`, `ux-md-generator`, etc.) |
| `node init-project.mjs --skip-tools` | Lightweight setup: creates `.env`, project name, bundled skill mirrors, and pre-commit hook offline |
| `node verify-governance.mjs` | Verifies `.ai/`, bundled skill manifests, English-only text, relative Markdown links, `UX.md` (`validate-ux.mjs`), tracked `.env`, secrets, unfinished stub markers (see [.ai/02-blackbox-rules.md](.ai/02-blackbox-rules.md)), merge conflicts, and file line limits |

---

## Repository structure

```text
Blueprint/
├── .agents/skills/
│   ├── oil-dev/                    # Repo map, L1-L3 planning, bug-fix, diff review & governance audit
│   ├── git-ship/                   # Rebase, PR creation, wait-and-merge CI waiter & squash merge
│   ├── oil-motion-effect/          # Spring physics token generator (10 stacks) & Web Animations kit
│   └── oil-visual-audit/           # Headless Chrome CDP layout/WCAG audit & @2x card renderer
├── .ai/
│   ├── 01-architecture.md          # System overview, tech stack & module boundaries
│   ├── 02-blackbox-rules.md        # Module isolation, security & Anti-Slop rules
│   ├── 03-roadmap.md               # Active milestone & task tracking
│   ├── 04-decisions.md             # Architecture Decision Records (ADR)
│   └── 05-patterns.md              # Concrete reference code patterns (< 300 lines/file)
├── .cursor/rules/
│   ├── core-governance.mdc         # Always-on Cursor governance, oil-dev, git-ship & README trigger
│   └── antislop.mdc                # Always-on Cursor Anti-Slop pointer (7 skills, "during" mode)
├── .github/
│   ├── workflows/governance.yml    # Automated CI check running verify-governance.mjs
│   ├── PULL_REQUEST_TEMPLATE.md    # Governance & verification checklist for PRs
│   └── copilot-instructions.md     # GitHub Copilot instructions
├── AGENTS.md                       # Single Source of Truth + "init" chat trigger
├── CLAUDE.md                       # Claude Code entrypoint
├── GEMINI.md                       # Gemini CLI / Antigravity entrypoint (@AGENTS.md)
├── opencode.json                   # OpenCode entrypoint (.ai/*.md + MCP servers)
├── .mcp.json                       # MCP config (Context7 + Task Master)
├── init-project.mjs                # Cross-platform project & skill initializer
└── verify-governance.mjs           # Zero-dependency governance, link, CJK & secret verifier
```
