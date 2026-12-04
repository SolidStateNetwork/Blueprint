# Showcase Card JSON Specification

Pass a JSON file or array of card objects to `visual-audit.mjs --showcase <spec.json>` to render crisp `@2x` PNG cards.

## Supported properties

- `id` (string): output filename stem (renders `<id>.png`).
- `layout`: `"hero"` | `"split-compare"` | `"before-after"` | `"changelog-card"` (default `"hero"`).
- `theme`: `"warm-paper"` | `"dark-studio"` | `"cool-gallery"` | `"blueprint-grid"` (default `"warm-paper"`).
- `ratio`: `"16:9"` (`1600x900`) | `"4:3"` (`1440x1080`) | `"1:1"` (`1200x1200`, default `"16:9"`).
- `eyebrow` (string): short category label above headline.
- `title` (string): primary headline.
- `subtitle` (string): concise one-sentence summary.
- `bullets` (string[]): up to 4 short factual points or changelog entries.
- `leftTitle`, `leftBody`, `rightTitle`, `rightBody` (strings): two-column labels for `split-compare` or `before-after`.
- `image` (string): optional relative path (resolved relative to `spec.json`) or `http(s)` URL for embedded screenshot preview.

## Example

```json
{
  "id": "release-hero",
  "layout": "hero",
  "theme": "blueprint-grid",
  "ratio": "16:9",
  "eyebrow": "v2.0 Architecture",
  "title": "Zero-Dependency Governance",
  "subtitle": "Deterministic pre-commit validation and cross-platform skill verification.",
  "bullets": [
    "Node.js 20+ ESM core",
    "Windows, Linux, and macOS verified",
    "100% English templates"
  ]
}
```
