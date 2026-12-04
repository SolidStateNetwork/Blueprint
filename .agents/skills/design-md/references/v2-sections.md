# DESIGN.md v2 Section Reference

Required core sections appear in strict order (`0`–`13` plus `6.5`; `2.5` is required when dark mode is enabled; `14`–`17` are optional). Every rule and token must reference measurable CSS values in backticks.

## Core Sections

| # | Heading | Required Content |
| :--- | :--- | :--- |
| `0` | `## 0. Brand Context` | 1-sentence functional product identity, specific target users, 3–5 brand adjectives backed by concrete CSS traits, and analyzed sources. |
| `1` | `## 1. Visual Theme & Atmosphere` | System-specific opening thesis, macro color/space, meso typography character, micro signature technique (e.g., borderless surfaces, tinted shadows), comparative framing, and 8–12 `Intent -- \`css-value\`` bullets. |
| `2` | `## 2. Color Palette & Roles` | Split into `### Brand Colors` (primary, accent, interactive states, status) and `### Structural Colors` (text ladder, surfaces, borders, shadows), plus mandatory `### Color Boundary Rules` (`L1`–`L4`). Minimum 8 entries with hex + CSS var + role. |
| `2.5` | `## 2.5. Dark Mode System` | *Conditional:* trigger selector (`.dark`, `prefers-color-scheme`, `[data-theme="dark"]`), full light-to-dark CSS variable mapping table, surface elevation stack, and contrast-adjusted text ladder. |
| `3` | `## 3. Typography Rules` | Primary/mono font stacks with fallbacks, complete type scale (`H1` through `caption/code` with size, line-height, weight, tracking), and tabular-num / wrapping rules. |
| `4` | `## 4. Component Stylings` | Exact height, padding, radius, border, surface, focus ring, and state styles for buttons, inputs, cards, badges, tables, navigation bars, and modals. |
| `5` | `## 5. Layout Principles` | Spacing base unit and scale, container max-widths (`px`), column grid rules, whitespace rhythm, and border radius scale. |
| `6` | `## 6. Depth & Elevation` | Flat vs. layered elevation ladder (`z-index` strata, hairline border opacity, directional vs. tinted `box-shadow` tokens, backdrop blur bounds). |
| `6.5` | `## 6.5. Motion System` | Motion intent, duration scale (`ms`), easing curves or spring parameters (`response`, `bounce`), enter/exit choreography rules, and `prefers-reduced-motion` fallback. |
| `7` | `## 7. Content & Voice` | UI copy tone, sentence-case vs. uppercase rules, verb-first button labeling, actionable empty/error copy formulas, and strict restraint on decorative icons/emojis. |
| `8` | `## 8. Do's and Don'ts` | Explicit `### Do` and `### Don't` visual implementation constraints paired with token rationale. |
| `9` | `## 9. Accessibility Contract` | WCAG AA/AAA minimum ratios (`4.5:1` body, `3:1` large/UI), `:focus-visible` ring thickness and offset, minimum hit targets (`44x44px` coarse pointer), and keyboard/ARIA guarantees. |
| `10` | `## 10. Responsive Behavior` | Breakpoint thresholds (`sm`/`md`/`lg`/`xl`), target touch-size rules on mobile, navigation/table collapsing patterns, and aspect-ratio image behavior. |
| `11` | `## 11. State Matrix` | Default, hover, active/pressed, focus, disabled, loading/skeleton, empty, and validation-error visual tokens across interactive controls and async views. |
| `12` | `## 12. Iconography` | Single icon library choice, stroke width, optical size scale (`16px`/`20px`/`24px`), baseline alignment with text, and accessibility (`aria-hidden` vs. label) contract. |
| `13` | `## 13. Agent Prompt Guide` | Self-contained quick token cheat-sheet, component generation prompt pattern, and pre-merge visual verification checklist (`oil-visual-audit`). |

## Optional Sections (`14`–`17`)

- `## 14. Pattern Compositions`: Recurring multi-component layouts (dashboards, split panes, command bars, settings forms).
- `## 15. Platform Adaptations`: Desktop/web vs. iOS/Android safe-area and input-modality adjustments.
- `## 16. Internationalization Notes`: Text expansion headroom (`+35%` for German/French UI copy), CJK/RTL mirroring, and locale-safe date/number widths.
- `## 17. Design Tokens Dictionary`: Machine-readable CSS Custom Properties (`:root` / `.dark`) or DTCG JSON block ready to paste into the app stylesheet.
