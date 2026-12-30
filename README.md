# @woodshed/ds

Woodshed's shared design system: a **Radix Scales–inspired token pipeline** that
compiles one semantic token source into the three targets each consumer needs —
static CSS, a Tailwind preset, and a typed JS/TS token object.

It exists so the personal apps (the website, `date-night`, `rosemary` RN, and the
forthcoming `sourdough` storefront) look like one house. Each app is its own git
repo, so the system is distributed as this versioned package rather than living in
a monorepo.

---

## Why a hand-rolled compiler (not `@radix-ui/colors`)

"Build on Radix Scales" is satisfied **architecturally**, not by depending on the
`@radix-ui/colors` package. We deliberately do *not* import it, for three reasons:

1. **Bespoke ramps.** The woodshed palette needs `rust`, `brass`, `amber`, `iron`
   and `green` ramps. `@radix-ui/colors` ships a fixed set of 31 hues × 12 steps;
   none of those bespoke ramps exist there, so importing it would mean ignoring
   most of it.
2. **Multi-target output.** The library emits CSS/SCSS/TS for its fixed palette
   only. It does not produce a Tailwind preset that wires a `ds-*` namespace, nor a
   typed token object for React Native / NativeWind.
3. **Theming layer.** Our per-theme `data-theme`/route scoping with **color-only**
   overrides on top of shared non-color primitives is a custom concern the library
   does not model.

What we *do* take from Radix Scales: the **pattern and vocabulary** — a primitive
color ramp feeding semantic aliases (`brand`, `accent`, `canvas`, `surface`,
`muted-foreground`, `danger`, `warning`, …), themed through CSS custom properties on
`:root` (default) and a scoped selector (override), with 12-step scale naming.
`@radix-ui/colors` can be layered in later for any standard hue if we want it.

---

## The pipeline

```
tokens/primitives.json          raw, semantic-free values (the ramps + non-color scales)
tokens/themes/*.json            per-theme semantic mappings (color only)
        │
        ▼   node bin/build.mjs   (npm run build)
        │
   ┌────┴─────────────┬───────────────────┐
   ▼                  ▼                   ▼
dist/css/         dist/tailwind/      dist/js/
tokens.css        preset.js           tokens.ts
static HTML site  Next.js / Tailwind   React Native /
(website)         (date-night)         NativeWind (rosemary)
```

Source of truth is **JSON**. The `dist/` outputs are generated and committed; never
hand-edited. Re-run `npm run build` after changing a token.

### Source files

- **`tokens/primitives.json`** — the raw palette. A `color` block of named ramps
  (`canvas`, `surface`, `border`, `foreground`, `on`, `frost`, `green`, `rust`,
  `amber`, `brass`, `iron`) plus the shared non-color scales: `radius`, `spacing`,
  `font`, `elevation`, `motion`, `zindex`. A top-level `$comment` string documents
  the file and is skipped by the compiler.
- **`tokens/themes/*.json`** — one file per theme. Each maps the **semantic color
  vocabulary** to `var(--ds-color-<ramp>-<step>)` references. `woodshed-green` is
  the default (`"default": true`); `rust` and `brass` are variants. A theme carries
  **`semantic.color` only** — it does not re-declare radius/spacing/font/…/zindex.

---

## The token model: primitives vs. semantic

Two layers, matching the Radix Scales mental model:

1. **Primitives** — raw values, emitted **once on `:root`** in the CSS target (and
   as `primitiveTokens` in the TS target). They never change per theme. This
   includes every non-color scale.
2. **Semantic** — the consumer-facing vocabulary (`bg`, `text`, `border`, `brand`,
   `accent`, `danger`, `warning`, …). A theme overrides **only `color`** by
   re-pointing the semantic color aliases at different ramp steps.

The result: switching a theme swaps the colors while radius, spacing, fonts,
elevation, motion and z-index stay constant. `THEMED_GROUPS = ["color"]` enforces
this in the compiler so a theme can't accidentally shadow a shared primitive.

### Semantic color names (the vocabulary)

| semantic | default theme source | meaning |
|---|---|---|
| `canvas` | `canvas-100` | page background |
| `surface` | `surface-50` | card / panel background |
| `surface-raised` | `surface-200` | lifted panel |
| `border` | `border-100` | strong divider |
| `border-subtle` | `canvas-200` | faint divider |
| `foreground` | `foreground-800` | primary text |
| `muted-foreground` | `foreground-400` | secondary text |
| `brand` | `green-600` | primary action |
| `brand-foreground` | `on-900` | text on brand |
| `accent` | `frost-600` | secondary highlight |
| `accent-foreground` | `on-900` | text on accent |
| `danger` | `rust-600` | destructive / urgent |
| `danger-foreground` | `on-900` | text on danger |
| `warning` | `amber-bg` | warning surface |
| `warning-foreground` | `amber-600` | text on warning |

---

## Consuming `@woodshed/ds`

The package publishes three entry points via its `exports` map.

### 1. Static CSS — the website

Ship `dist/css/tokens.css` into the static site's CSS bundle:

```html
<link rel="stylesheet" href="/tokens.css" />
```

Then style with the semantic CSS variables:

```css
.card {
  background: var(--ds-color-surface);
  color: var(--ds-color-foreground);
  border: 1px solid var(--ds-color-border);
}
```

### 2. Tailwind preset — Next.js / Tailwind (date-night)

Spread the preset into the app's Tailwind config:

```js
// tailwind.config.js
const dsPreset = require("@woodshed/ds/tailwind/preset");

module.exports = {
  presets: [dsPreset],
  content: ["./app/**/*.tsx"],
};
```

It extends the `ds` namespace for `colors`, `borderRadius` and `spacing`, each wired
to `var(--ds-color-*)` / `var(--ds-radius-*)` / `var(--ds-spacing-*)`:

```tsx
<div className="bg-ds-surface text-ds-foreground border-ds-border rounded-ds-md p-ds-md" />
```

**Consumers must still ship `css/tokens.css`** — that file carries the primitive
scale and the active theme; the preset only gives Tailwind a namespace for it.

### 3. Typed token object — React Native / NativeWind (rosemary)

Import the typed object for the app's theming module:

```ts
import { primitiveTokens, themes } from "@woodshed/ds/js/tokens";

// primitives (radius/spacing/…/zindex) never vary per theme:
const cardStyle = {
  borderRadius: primitiveTokens.radius.md, // "12px"
  zIndex: primitiveTokens.zindex.modal,    // "100"
};

// per-theme color:
const color = themes["rust"].color.brand; // "var(--ds-color-rust-600)"
```

The TS target exposes:
- `DsTheme` / `Theme` — the **color-only** per-theme surface (`THEMED_GROUPS`).
- `primitiveTokens` — every non-color scale plus the raw color ramps.
- `themes` — the active themes, projected to their color surface.

---

## Theming

Theming swaps the semantic color aliases under a scoped selector. The CSS target
emits the default theme on `:root` and every other theme under `[data-theme='…']`:

```css
:root { …default theme… }
[data-theme='rust'] { …rust overrides… }
[data-theme='brass'] { …brass overrides… }
```

Activate a theme on any scope:

```html
<!-- app-wide -->
<html data-theme="brass">
<!-- or a single route / section -->
<main data-theme="rust">
```

For the Next.js preset, set `data-theme` on the root element (or a route layout)
and the same CSS variables re-resolve. For React Native, pick a `themes[name].color`
object and feed it to NativeWind / your style factory.

### Adding a theme

1. Create `tokens/themes/<name>.json` with `name`, `displayName`, `description` and
   `semantic.color` — reference existing ramp steps via `var(--ds-color-…)`. Add
   `"default": true` only to one theme (it must not collide with the existing
   default).
2. `npm run build` regenerates all three targets; the new theme is appended under its
   `[data-theme='<name>']` selector and added to `themes` in the TS output.
3. Provide **evidence**: a component-showcase screenshot of the new palette (see
   *Evidence & verification* below).

A new theme should only re-point colors. If a theme needs a *new ramp* (a new hue),
add that ramp to `tokens/primitives.json` first, then reference it from the theme.

---

## Evidence & verification

Per the workspace PR workflow, a theme PR is not "done" until it carries evidence.
Theme variants (`rust`, `brass`) ship a **component-showcase screenshot** of the new
palette. Static showcases are rendered with a lightweight top-level headless browser
(local only — the expensive part of the pipeline); rosemary's recorder stays paused.

---

## Build & verify

```bash
npm run build      # node bin/build.mjs → regenerates dist/
npm run clean      # rm -rf dist
node bin/build.mjs # one-off
```

The compiler is pure Node, no dependencies, `node >= 18`. It:
- emits non-color primitives **once** on `:root` (skips `$`-prefixed meta keys),
- emits the default theme on `:root` and each variant under `[data-theme='…']`,
- re-points `radius`/`spacing` in the Tailwind preset to the shared primitive scales,
- projects each theme to its **color-only** surface for the TS target,
- strips `$`-prefixed meta keys from `primitiveTokens`.

---

## Status & roadmap

- **Done.** Scaffold: `primitives.json` + three themes + the three-target compiler +
  this README + `package.json`. Default theme = **Woodshed Green** (sage brand
  `#2f6f4f`, frost-blue accent `#3f7fbf`) — the de-facto seed already shipped in the
  website and rosemary.
- **Next.** Wire the website as the first consumer (swap its inline `:root` for
  `dist/css/tokens.css`); author the `rust` and `brass` variant PRs with showcase
  screenshots.
- **Later, separate phase.** Add NativeWind to `rosemary` and re-export its
  `lib/theme.js` through `@woodshed/ds/js/tokens`; migrate hardcoded colors. Then
  `date-night` (Next.js) adopts the Tailwind preset; `sourdough` (greenfield) adopts
  the package from the start.
