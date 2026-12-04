---
name: oil-motion-effect
description: Physics-based UI motion rules, damped spring token solver across 10 stacks, and reduced-motion Web Animations helpers. Use when building transitions, modals, drawers, tabs, or micro-interactions; do not use for static layouts or video rendering.
license: MIT
---

# UI Motion & Spring Physics

Design crisp, interruptible interface motion derived from real damped spring physics rather than arbitrary generic CSS ease-in-out defaults.

## 1. Spring presets and easings

Generate copy-ready tokens for CSS `linear()`, Tailwind v3/v4, Motion, React Spring, Reanimated, GSAP, SwiftUI, UIKit, Jetpack Compose, or Flutter via [scripts/spring.mjs](scripts/spring.mjs):

```bash
node .agents/skills/oil-motion-effect/scripts/spring.mjs snap --format css
node .agents/skills/oil-motion-effect/scripts/spring.mjs --tokens --format tailwind
```

| Preset | Response / Bounce | Intended UI Role |
| :--- | :--- | :--- |
| `snap` | `0.28s` / `0.12` | Toggles, active tab indicators, checkboxes, compact switches |
| `glide` | `0.42s` / `0` | Panels, drawers, accordions, popovers, dialogs |
| `flow` | `0.50s` / `0` | View switches, large spatial shifts, hero choreography |
| `pop` | `0.32s` / `0.32` | Small celebratory badges, likes, success checkmarks only |

Non-spring easings for direct response or exit transitions:
- `out`: `cubic-bezier(0.23, 1, 0.32, 1)` (press feedback, quick deceleration)
- `in-out`: `cubic-bezier(0.77, 0, 0.175, 1)` (symmetrical state toggles)
- `exit`: `cubic-bezier(0.55, 0, 1, 0.45)` (elements leaving screen at ~65% entrance duration)

## 2. Sixteen anti-default motion rules

1. Animate only GPU-friendly compositor properties (`transform`, `translate`, `scale`, `opacity`, `clip-path`).
2. Never animate `width`, `height`, `top`, `left`, or `margin` for interactive UI transitions.
3. Give button presses immediate `out` contraction (~90ms) and spring `snap` release.
4. Keep exits faster than entrances (`~65%` of enter duration, capped around `260ms`).
5. Use `pop` bounce strictly on small badges/icons, never on full panels or modals.
6. Set `transform-origin` toward the trigger element for popovers, menus, and dialogs.
7. Support mid-flight interruption by retargeting from the current computed visual state rather than snapping back to frame zero.
8. Gate every translation, scale, and scroll animation under `prefers-reduced-motion: reduce`, falling back to short opacity fades (`<= 150ms`) or instant state changes.
9. Cap staggered list entrances to a total choreography window `<= 800ms` so lists never delay user input.
10. Keep dense data-heavy workspaces and tables calm: reserve spring motion for overlays, tabs, and direct manipulation.
11. Match pointer release velocity into drag/sheet springs instead of restarting at zero velocity.
12. Pair `clip-path` morphs (`morphClip`) instead of scale distortion when morphing rectangular cards/buttons.
13. Clean up finished Web Animations (`anim.cancel()` after settling) so residual fills never override CSS hover states.
14. Respect `UX.md` viewport and scroll ownership: never trap scrolling during sticky scroll progress (`scrub`).
15. Never leave initial hero elements stuck at `opacity: 0` if intersection triggers fail or motion is reduced.
16. Verify interactive motion states visually in a real browser (`oil-visual-audit`) before declaring UI polish complete.

## 3. Browser runtime & patterns

For framework-agnostic browser apps, import the zero-dependency Web Animations utilities from [assets/motion-kit.js](assets/motion-kit.js) (`feel`, `press`, `enter`, `exit`, `stagger`, `flip`, `morphClip`, `countTo`, `scrub`, `drag`). See [patterns-and-stacks.md](references/patterns-and-stacks.md) for concrete component patterns.
