---
name: design-md
description: Author, extract, and validate 17-section DESIGN.md v2 visual system specifications for UI projects. Use when creating, updating, or auditing DESIGN.md tokens and visual rules; do not use for UX route/flow skeletons (use ux-md-generator) or backend-only services.
license: MIT
---

# DESIGN.md v2 Visual System Workflow

Define or extract a self-contained, token-backed `DESIGN.md` specification so any coding agent can build visually consistent UI components without guesswork.

## 1. File header and document structure

Start every `DESIGN.md` with the 3-line HTML metadata header, one blank line, and the title:

```markdown
<!-- Generated: YYYY-MM-DD | Source: greenfield|<url> | Pages: <count> | Framework: <name|none> | Format: v2 -->
<!-- This is not the official design system. Colors, fonts, and spacing may not be 100% accurate. -->
<!-- Generated with design-md workflow (DESIGN.md v2 specification) -->

# Design System: <BrandName>
```

Include all **14 core numbered sections (`0` through `13`, plus `6.5` Motion System)**, conditional section **`2.5. Dark Mode System`** whenever dark mode is supported, and optional sections **`14` through `17`** when needed. See the full section-by-section contract in [references/v2-sections.md](references/v2-sections.md).

## 2. Greenfield vs. reference extraction

- **From an established preset:** Offer curated presets from [getdesign.md](https://getdesign.md/) or [shadcn.io](https://www.shadcn.io/), then normalize them into the `DESIGN.md` v2 sections below.
- **From a live URL or screenshot:** When `.agents/skills/antislop-pixel/SKILL.md` is installed, extract computed palette, font scale, radii, spacing, and surface hierarchy first; otherwise inspect CSS custom properties and Tailwind theme tokens directly from the codebase.
- **From scratch (greenfield):** Establish product identity, surface polarity (light/dark), 1 primary chromatic accent, 1 typography pair, and measurable spacing/radius scales with the user before writing UI components.

## 3. Authoring rules (measurable values only)

- **Concrete CSS values:** Back every design claim with verbatim backticked values (`#hex`, `oklch(...)`, `px`, `rem`, font weights, letter-spacing, box-shadow, cubic-bezier/spring parameters). Never write vague phrases like "modern look" or "clean spacing" without values.
- **Name roles semantically:** Never use generic names like `Blue 1` or `Gray Light`. Pair descriptive names with CSS variable names (e.g., `--color-accent-primary`, `--surface-elevated`) and functional roles.
- **Enforce Color Boundary tiers (`L1`–`L4`):**
  - `L1` Infrastructure (canvas, primary text ladder, hairline borders, neutral surfaces).
  - `L2` System (brand CTA, focus ring, status semantics: success, warning, danger).
  - `L3` Campaign / seasonal accents (isolated and dated if present; never leak into forms or navigation).
  - `L4` Content imagery colors (omitted from the permanent token palette).
- **Motion & audit pairing:** Feed Section `6.5` motion tokens directly into `.agents/skills/oil-motion-effect/SKILL.md` (`spring.mjs`) and verify rendered pages against Section `9` WCAG contrast ratios and Section `10` viewports via `.agents/skills/oil-visual-audit/SKILL.md`.

## 4. Security, privacy, and boundaries

- Keep visual tokens strictly separated from structural navigation, route trees, and 4-state behavior (those belong in `UX.md` via `ux-md-generator`).
- Never embed internal staging URLs, auth cookies, or proprietary user data in `DESIGN.md` metadata or example screenshots.
- Apply `antislop-ui` and `antislop-human` rules so generated palettes avoid generic cliché gradients, unreadable muted contrast, or synthetic metrics.
