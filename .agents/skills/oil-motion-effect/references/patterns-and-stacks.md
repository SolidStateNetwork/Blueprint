# UI Motion Patterns & Stack Integration

## 1. Choosing the right preset per interaction

| Component / Pattern | Motion Mechanism | Feel | Exit Behavior |
| :--- | :--- | :--- | :--- |
| Button / icon press | `scale: 0.97` via CSS `scale` | `out` (`90ms`) down -> `snap` up | Immediate release |
| Modal / dialog | `opacity` + `translateY(8px)` + `scale(0.98)` | `glide` with trigger `transformOrigin` | `exit` (`~65%` duration) |
| Slide-over drawer / sheet | `translate` along edge + backdrop fade | `glide` (`drag()` for touch dismiss) | `exit` (`<= 240ms`) |
| Shared active tab pill | FLIP layout transform (`flip(el, prev)`) | `snap` | Interruptible retargeting |
| Expanding pill -> panel | `clip-path` morph (`morphClip`) | `glide` | `exit` at `50%` duration |
| Toast / notification stack | `enter` from edge + staggered list | `glide` (`maxTotal <= 500ms`) | `exit` (`140ms`) |
| Numeric KPI counter | Cubic ease-out (`countTo`) | `480ms` | Instant under reduced motion |
| Celebration badge / checkmark | Small subtle overshoot | `pop` | Clean settle (`anim.cancel()`) |

## 2. React / Next.js / Tailwind integration tips

- **CSS / Tailwind v4:** Generate variables once via `node .agents/skills/oil-motion-effect/scripts/spring.mjs --tokens --format tailwind` and place them inside `@theme` in your `DESIGN.md`-backed stylesheet.
- **Reduced motion CSS rule:** Always include a global media query alongside spring utilities:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
  ```
- **Motion / React:** Always pass explicit `stiffness` and `damping` from `spring.mjs --format motion` instead of guessing `duration` on physics springs.
