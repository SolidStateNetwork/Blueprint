# Project Operations & AI Governance

## 0. Quick-init trigger (`init` in chat)
When the user starts a session by typing `init` (or `init: <project description>`):
1. **Never overwrite `AGENTS.md`** (do not replace this file with a generic `/init` summary).
2. Check if `.env` **and** `.agents/skills/ux-md-generator/` exist; if either is missing, run `node init-project.mjs` first.
3. If no project description was provided, ask 3 short questions (1. Project purpose, 2. Tech stack, 3. Core modules). Once answered (or given inline after `init:`), populate all five `.ai/` template files (`01-architecture.md` through `05-patterns.md`) for the target project.
4. **UI, `DESIGN.md`, and `UX.md` setup (for projects with a frontend or UI):**
   - **Visual system (`DESIGN.md`):** Offer presets from [getdesign.md](https://getdesign.md/) or [shadcn.io](https://www.shadcn.io/), or author a 17-section `DESIGN.md` v2 spec using `.agents/skills/design-md/SKILL.md` (paired with `.agents/skills/antislop-pixel/SKILL.md` when installed).
   - **Structural skeleton (`UX.md`):** When `.agents/skills/ux-md-generator/SKILL.md` is installed, generate a 12-section `UX.md` v1 specification covering the app shell, route flows, 4-state view matrix, and responsive breakpoint reflow.
   - **Motion and browser audit:** Use `.agents/skills/oil-motion-effect/SKILL.md` for spring tokens and `.agents/skills/oil-visual-audit/SKILL.md` for headless Chrome/Edge DOM and WCAG verification.

## 1. Core mandate (read first)
Before modifying any file, read `.ai/01-architecture.md` through `.ai/05-patterns.md`. In the raw `Blueprint` template these files stay empty (`<!-- Populated during project init -->`); once initialized in a target project, treat them as binding project contracts.

## 2. Hard constraints
- **No unapproved dependencies:** Never install packages or libraries without explicit user confirmation and an entry in `.ai/04-decisions.md`.
- **Blackbox integrity and no silent drift:** Communicate only across documented module interfaces. If a request conflicts with `.ai/01-architecture.md` or `.ai/02-blackbox-rules.md`, stop, explain the conflict, and confirm before editing.
- **Code and security hygiene:** Never leave unfinished production stub markers (`implement later`) or empty error-swallowing `catch` blocks; use parameterized queries and array-form command arguments; validate untrusted inputs fail-closed; keep secrets strictly in `.env` (never hardcoded or committed); ensure all file paths and scripts run cleanly on Windows and Linux.
- **Module discipline and plan-first workflow:** Paraphrase multi-file or architectural plans before editing and keep code modules modular (`<= 300` lines recommended). Follow `.agents/skills/oil-dev/SKILL.md` (`repo-map.mjs`, `L1`–`L3` planning, TDD, root-cause debugging, `review-helper.mjs`, `audit-repo.mjs`) and `.agents/skills/git-ship/SKILL.md` (push or merge only when explicitly requested).
- **Security and README skills:** Apply installed `trailofbits` security skills when modifying auth, crypto, inputs, workflows, or dependencies. Load `.agents/skills/readme-craft/SKILL.md` whenever creating or updating `README.md` (`README.*.md`); sync inline doc updates directly without blocking on interactive prompts.
- **Fresh verification gate:** Never claim completion without running `node verify-governance.mjs` and the repository test suite in the current turn and observing clean output.

## 3. Mandatory post-task protocol
After completing work in an initialized target project (not the raw `Blueprint` template repository itself):
1. Run `node verify-governance.mjs` plus project tests and linters.
2. Update task state in `.ai/03-roadmap.md` and record structural or library choices in `.ai/04-decisions.md`.
3. Report modified files and verified commands factually.

## 4. Project commands (customize per project)
- **Governance check:** `node verify-governance.mjs`
- **Template / project tests:** `node --test tests/*.test.mjs`
- **Repository audit:** `node .agents/skills/oil-dev/scripts/audit-repo.mjs --strict`
- **Doctor / setup check:** `node init-project.mjs --doctor`

## 5. Dev profile
- `quick-test`: `node verify-governance.mjs`
- `full-test`: `node --test tests/*.test.mjs`
- `merge-gate`: `node verify-governance.mjs`
- `high-risk`: `verify-governance.mjs`, `init-project.mjs`, `skills-lock.json`, `.github/workflows/**`
- `file-limit`: `300`

<!-- antislop:start -->
## antislop
When installed under `.agents/skills/` (or `.claude/skills/`), read the relevant Anti-Slop skill files before UI, copy, accessibility, mobile layout, code comment, or pixel-extraction work:
- Core filter: `antislop`: `.agents/skills/antislop/SKILL.md`
- UI / visual: `antislop-ui`: `.agents/skills/antislop-ui/SKILL.md`
- Copy & text: `antislop-copywriting`: `.agents/skills/antislop-copywriting/SKILL.md`
- People / a11y: `antislop-human`: `.agents/skills/antislop-human/SKILL.md`
- Mobile / responsive: `antislop-layoutmobile`: `.agents/skills/antislop-layoutmobile/SKILL.md`
- Code comments: `antislop-code`: `.agents/skills/antislop-code/SKILL.md`
- Pixel reference: `antislop-pixel`: `.agents/skills/antislop-pixel/SKILL.md`
Follow the core skill's "Two Usage Modes" order (explicit session override -> global preference if set -> default to `during`). When `--skip-tools` is active, apply the core rules inline (no fake metrics, no hype copy, no redundant banner comments, verified contrast and reflow).
<!-- antislop:end -->
