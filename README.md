# Blueprint

[![AI Governance & Integrity Check](https://github.com/SolidStateNetwork/Blueprint/actions/workflows/governance.yml/badge.svg)](https://github.com/SolidStateNetwork/Blueprint/actions/workflows/governance.yml)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)](init-project.mjs)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20macOS-blue)]()

Cross-platform project template giving **OpenCode**, **Antigravity / Gemini CLI**, **Claude Code**, **Cursor**, **OpenAI Codex**, and **GitHub Copilot** one shared governance entrypoint (`AGENTS.md`), an empty-until-init architecture memory bank (`.ai/`), six bundled zero-dependency English workflow skills, SHA-pinned external skill provisioning (`skills-lock.json`), and automated pre-commit plus CI verification without OS symlinks.

---

## Quickstart

1. Click **Use this template** > **Create a new repository** on GitHub and clone your new repo.
2. Open the project in your AI coding agent and type in chat:

```text
init
```

*(Or include your brief directly: `init: Build a Python FastAPI service with PostgreSQL and Redis`)*

### What `init` does

1. Runs `node init-project.mjs` if `.env` or `.agents/skills/ux-md-generator/` are missing.
2. Restores all 17 commit-SHA-pinned external skills from [skills-lock.json](skills-lock.json) in one parallel pass (`install --frozen-lockfile`), creates `.env` / `.env.example`, chains `node verify-governance.mjs` into the Git `pre-commit` hook (`git rev-parse --git-path hooks`), and mirrors skills into `.claude/skills/` for Claude Code.
3. Asks 3 short questions (or reads your `init:` prompt) and populates all five clean `.ai/` files (`.ai/01-architecture.md` through `.ai/05-patterns.md`) for your repository.
4. **If your project includes a UI or frontend:** sets up `DESIGN.md` v2 (via bundled [design-md](.agents/skills/design-md/SKILL.md), [getdesign.md](https://getdesign.md/), or [shadcn.io](https://www.shadcn.io/)) and `UX.md` v1 (via [`SolidStateNetwork/ux.md`](https://github.com/SolidStateNetwork/ux.md)), paired with `oil-motion-effect` and `oil-visual-audit`.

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

  AG["AGENTS.md<br/>(Rules, Hard Constraints & Dev Profile)"]

  subgraph Memory[".ai/ Clean Memory Templates"]
    A1["01-architecture.md"]
    A2["02-blackbox-rules.md"]
    A3["03-roadmap.md"]
    A4["04-decisions.md"]
    A5["05-patterns.md"]
  end

  subgraph Guardrails["Bundled & SHA-Pinned Guardrails"]
    BN["6 Bundled MIT Skills<br/>(oil-dev, git-ship, oil-motion-effect,<br/>oil-visual-audit, design-md, readme-craft)"]
    SK["SHA-Pinned Lockfile (skills-lock.json)<br/>(anti-slop, trailofbits, anthropics, ux.md)"]
    MC["Cross-Harness Context7 MCP<br/>(.agents/mcp/npx-stdio.mjs)"]
    VG["verify-governance.mjs + node --test<br/>(Pre-Commit & GitHub Actions)"]
  end

  OC & GM & CL & CR & CP --> AG
  AG --> Memory
  AG --> Guardrails
```

---

## Supported AI agents

| Agent | Native Entrypoint | MCP & Skill Wiring |
| :--- | :--- | :--- |
| **OpenCode** | `opencode.json` + `AGENTS.md` | Loads `AGENTS.md`, `.ai/*.md`, `.agents/skills/`, and Context7 via `.agents/mcp/npx-stdio.mjs` |
| **Antigravity / Gemini CLI** | `GEMINI.md` (`@AGENTS.md`) | Imports `AGENTS.md`, enforces `.ai/`, and reads `.agents/skills/` |
| **Claude Code** | `CLAUDE.md` + `.mcp.json` | Reads `.claude/skills/` (mirrored by `init-project.mjs`) and Context7 in `.mcp.json` |
| **Cursor** | `.cursor/rules/*.mdc` + `.cursor/mcp.json` | Enforces governance, Anti-Slop (`during`), `.agents/skills/`, and Context7 |
| **OpenAI Codex** | `AGENTS.md` | Reads root `AGENTS.md` and `.agents/skills/` natively |
| **GitHub Copilot** | `.github/copilot-instructions.md` + `.vscode/mcp.json` | Loads `AGENTS.md`, `.agents/skills/`, and VS Code `servers.context7` |

---

## Bundled workflow skills (`.agents/skills/`, 100% English, MIT)

These six zero-dependency Node.js / Markdown skills ship directly inside the repository (and remain tracked in Git while `.gitignore` excludes provisioned third-party downloads):

| Skill | Included Scripts & References | Purpose in Workflow |
| :--- | :--- | :--- |
| **`oil-dev`** | `repo-map.mjs`, `review-helper.mjs`, `audit-repo.mjs`, `shared.mjs`, `workflows-and-simplify.md` | Read-only repo mapping, `L0` discovery + `L1`–`L3` planning, TDD (`Red -> Green -> Refactor`), root-cause debugging + `git bisect`, diff-scope review, `Simplify` pass, link auditing, and branch board |
| **`git-ship`** | `wait-and-merge.mjs` | Rebase onto `main`, PR creation, bounded CI + Vercel status polling, squash merge, and remote/local branch cleanup |
| **`oil-motion-effect`** | `spring.mjs`, `motion-kit.js`, `patterns-and-stacks.md` | Anti-default motion rules, damped spring solver across 10 web/mobile stacks, and reduced-motion-safe Web Animations helpers |
| **`oil-visual-audit`** | `chrome-cdp.mjs`, `visual-audit.mjs`, `seo-audit.mjs`, `showcase-spec.md` | Zero-Playwright headless Chrome/Chromium/Edge capture, DOM/overflow/WCAG-contrast + `--seo` metadata auditing over CDP, and `@2x` product showcase card rendering |
| **`design-md`** | `SKILL.md`, `references/v2-sections.md` | Clean 17-section `DESIGN.md` v2 token specification with measurable CSS roles and `L1`–`L4` color boundaries |
| **`readme-craft`** | `SKILL.md` | Repository-fact-verified GitHub `README.md` structuring, Anti-Slop copy rules, and optional showcase card pairing |

---

## Provisioned external skills and MCP (`skills-lock.json`)

Running `node init-project.mjs` installs external skills deterministically from **4 external suppliers** plus first-party `SolidStateNetwork/ux.md` using `--copy` (no Windows symlinks), while `.gitignore` keeps them out of your repository diffs:

| Source | License | Pinned Selection | Purpose |
| :--- | :---: | :--- | :--- |
| **`miqdadbadjuber/anti-slop`** | `MIT` | All 7 skills (`antislop*`) | Filters generic AI UI, hype copy, a11y gaps, broken mobile reflow, banner comments, and extracts tokens (`antislop-pixel`) |
| **`trailofbits/skills`** | `CC-BY-SA-4.0` | `sharp-edges`, `differential-review`, `supply-chain-risk-auditor`, `property-based-testing`, `fp-check`, `variant-analysis`, `agentic-actions-auditor` | Prevents insecure API defaults, audits git diffs, vets lockfiles, guides property tests, filters false positives, and audits GitHub Actions |
| **`anthropics/skills`** | `Apache-2.0` | `frontend-design`, `mcp-builder` | Production UI craft plus TypeScript/Python MCP server architecture and validation guidance |
| **`@upstash/context7-mcp`** (`4.9.4`) | `MIT` | `.mcp.json`, `.vscode/mcp.json`, `.cursor/mcp.json`, `opencode.json` | Keyless, version-accurate official library docs launched cross-platform via `.agents/mcp/npx-stdio.mjs` |
| **`SolidStateNetwork/ux.md`** *(1st-party)* | `MIT` | `ux-md-generator` | Generates, lints (`validate-ux.mjs`), diffs, and previews 12-section `UX.md` v1 application skeletons |

### Optional stack add-ons (install only when a project needs them)

- **PostgreSQL optimization:** `npx skills add supabase/agent-skills --skill supabase-postgres-best-practices --copy -y`
- **Full interactive E2E browser flows:** `npx skills add microsoft/playwright-cli --skill playwright-cli --copy -y`
- **Extended SDLC playbooks (`CONSTRAINTS.md`, migrations, observability):** `npx skills add addyosmani/agent-skills --skill api-and-interface-design constraint-driven-development deprecation-and-migration observability-and-instrumentation performance-optimization --copy -y`
- **React / Next.js:** `npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices vercel-composition-patterns --copy -y`
- **SaaS CRO, onboarding, pricing & SEO playbooks:** `npx skills add coreyhaines31/marketingskills --skill product-marketing cro onboarding pricing seo-audit schema --copy -y` *(keep `antislop-copywriting` active so generated copy avoids hype filler)*
- **Searchable palette, font-pairing & UI style catalog (Python 3):** `npx skills add nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max --copy -y` *(feed lookup outputs into `DESIGN.md` v2 and `UX.md` v1 instead of creating a parallel `design-system/MASTER.md`)*

### Runtime prerequisites

- **Core governance, skills, and tests (`verify-governance.mjs`, `oil-dev`, `oil-visual-audit`):** **Node.js 22+** (required for built-in `WebSocket` and `node --test`).
- **Browser audits:** locally installed Chrome, Chromium, or Microsoft Edge (`CHROME_PATH` supported).
- **PR shipping & lockfile/supply-chain checks (`git-ship`, `trailofbits`):** authenticated GitHub CLI (`gh`), plus `uv` / Python 3.11+ when running `supply-chain-risk-auditor` or `antislop-pixel`.

---

## CLI commands

| Command | Description |
| :--- | :--- |
| `node init-project.mjs` | Restores all 17 SHA-pinned external skills from `skills-lock.json`, creates `.env`, installs/chains the pre-commit hook, and mirrors skills to `.claude/skills/` |
| `node init-project.mjs --update` | Updates external skills from the 4 curated sources and refreshes `skills-lock.json` |
| `node init-project.mjs --skip-tools` | Offline lightweight init: creates `.env`, chains the pre-commit hook, and mirrors the 6 bundled skills into `.claude/skills/` |
| `node init-project.mjs --clean` | Removes provisioned external skills and `.claude/skills/` / `.cursor/skills/` mirrors while keeping the 6 bundled skills |
| `node init-project.mjs --doctor` | Verifies Node `>=22`, `git`, `gh`, Chrome/Edge, valid MCP/lockfile JSON configs, and Claude skill parity |
| `node verify-governance.mjs` | Validates governance files, JSON configs, `.gitignore` `.env` rules, CI action SHA pins, `UX.md`, secrets, merge markers, CJK leaks, broken Markdown links, unfinished production stubs, and module line budgets |
| `node --test tests/*.test.mjs` | Runs the zero-dependency unit and integration test suite for governance, init, and bundled skill scripts |

---

## Repository structure

```text
Blueprint/
├── .agents/
│   ├── mcp/npx-stdio.mjs            # Cross-platform zero-dep Node launcher for stdio MCPs
│   └── skills/
│       ├── oil-dev/                 # Repo map, L1-L3 planning, TDD, debugging, diff review & audit
│       ├── git-ship/                # Rebase, PR creation, CI/Vercel waiter & squash merge
│       ├── oil-motion-effect/       # Damped spring solver (10 stacks) & reduced-motion Web Animations
│       ├── oil-visual-audit/        # Headless Chrome CDP layout/WCAG/SEO audit & @2x showcase renderer
│       ├── design-md/               # 17-section DESIGN.md v2 visual specification guide
│       └── readme-craft/            # Verified README.md structure & Anti-Slop documentation workflow
├── .ai/                             # Clean placeholder templates populated on project init
│   ├── 01-architecture.md
│   ├── 02-blackbox-rules.md
│   ├── 03-roadmap.md
│   ├── 04-decisions.md
│   └── 05-patterns.md
├── .cursor/
│   ├── mcp.json                     # Cursor Context7 MCP config
│   └── rules/                       # Always-on governance & Anti-Slop rules
├── .github/
│   ├── workflows/governance.yml     # SHA-pinned CI running verify-governance.mjs + node --test
│   ├── PULL_REQUEST_TEMPLATE.md     # PR verification checklist
│   └── copilot-instructions.md      # GitHub Copilot instructions
├── .vscode/mcp.json                 # VS Code GitHub Copilot Context7 MCP config
├── tests/                           # Zero-dependency node:test suite
├── .mcp.json                        # Claude Code / Copilot CLI Context7 MCP config
├── AGENTS.md                        # Single Source of Truth + "init" trigger + Dev profile
├── CLAUDE.md                        # Claude Code entrypoint
├── GEMINI.md                        # Antigravity / Gemini CLI entrypoint (@AGENTS.md)
├── opencode.json                    # OpenCode entrypoint (.ai/*.md + Context7 MCP)
├── skills-lock.json                 # Commit-SHA-pinned v2 lockfile for 17 external skills
├── init-project.mjs                 # Cross-platform initializer, mirror, clean & doctor CLI
└── verify-governance.mjs            # Zero-dependency governance, JSON, CI, link & secret verifier
```
