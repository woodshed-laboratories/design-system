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
`:root` (default) and a scoped selector (override), with primitive-ramp-to-
semantic-alias naming.
`@radix-ui/colors` can be layered in later for any standard hue if we want it.

---

## The pipeline

```
tokens/primitives.json          raw, semantic-free values (the ramps + non-color scales)
tokens/themes/*.json            per-theme semantic mappings (color only)
        │
        ▼   node bin/build.mjs   (npm run build)
        │
    ┌────┴─────────────┬───────────────────┬──────────────────────────┐
    ▼                  ▼                   ▼                          ▼
 dist/css/         dist/tailwind/      dist/js/               dist/js/
 tokens.css        preset.js           tokens.ts              tokens.native.js
 static HTML site  Next.js / Tailwind  React Native /         CSS-free (resolved
 (website)         (date-night)        NativeWind (rosemary)  hex + numeric scales)
                                        via bundler            rosemary lib/theme.js
```

Source of truth is **JSON**. The `dist/` outputs are generated and committed; never
hand-edited. Re-run `npm run build` after changing a token.

### Source files

- **`tokens/primitives.json`** — the raw palette. A `color` block of **16 named
  ramps** — `canvas`, `surface`, `border`, `foreground`, `on`, `frost`, `ink`,
  `smoke`, `cream`, `green`, `rust`, `amber`, `brass`, `gold`, `iron`, `plum` —
  plus the shared non-color scales: `radius`, `spacing`, `font`, `elevation`,
  `motion`, `zindex`. Ramps are **flat keys** (`foreground-400`, `green-500`),
  grouped by the prefix before the first `-`; each ramp carries its own step count,
  there is no fixed 12-step grid. A top-level `$comment` string documents the file
  and is skipped by the compiler.
- **`tokens/themes/*.json`** — one file per theme, **auto-discovered** by the
  compiler and the Storybook toolbar (a new theme is a file drop, no config).
  Each maps the **semantic color vocabulary** to `var(--ds-color-<ramp>-<step>)`
  references. `woodshed-green` is the default (`"default": true`); `rust`, `brass`
  and `saxymofo` are variants. A theme carries **`semantic.color` only** — it does
  not re-declare radius/spacing/font/…/zindex.

---

## The token model: primitives vs. semantic

Two layers, matching the Radix Scales mental model:

1. **Primitives** — raw values, emitted **once on `:root`** in the CSS target (and
   as `primitiveTokens` in the TS target). They never change per theme. This
   includes every non-color scale.
2. **Semantic** — the consumer-facing vocabulary (`canvas`, `surface`,
   `muted-foreground`, `border`, `brand`, `accent`, `danger`, `warning`, …). A theme
   overrides **only `color`** by re-pointing the semantic color aliases at different
   ramp steps.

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
| `muted-foreground` | `foreground-500` | secondary text |
| `brand` | `green-600` | primary action |
| `brand-foreground` | `on-900` | text on brand |
| `brand-dark` | `green-700` | stronger / pressed brand |
| `accent` | `frost-700` | secondary highlight |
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

// per-theme color (themes is an array; color lives under .semantic.color):
const rust = themes.find((t) => t.name === "rust")!;
const color = rust.semantic.color.brand; // "var(--ds-color-rust-600)"
```

The TS target exposes:
- `DsTheme` / `Theme` — the **color-only** per-theme surface (`THEMED_GROUPS`).
- `primitiveTokens` — every non-color scale plus the raw color ramps.
- `themes` — the active themes, projected to their color surface.

> **Note:** the TS target's color values are `var(--ds-color-*)` refs, which only
> resolve in a CSS runtime. If your React Native app can't ship `tokens.css`,
> use the native target below instead.

### 4. Native tokens — React Native without a CSS runtime (rosemary)

`@woodshed/ds/js/tokens.native` is the CSS-free projection: every theme's 16
semantic colors **resolved to raw hex**, and the spacing / radius / font scales
as **plain numbers** (RN units). Safe for Metro, Hermes, and plain Node — no
bundling, no `var()` refs, no `px` strings.

```js
import { theme, primitiveTokens, spacing, radius } from "@woodshed/ds/js/tokens.native";

const t = theme("woodshed-green"); // or any of the shipped themes
t.color.brand;                      // "#2f6f4f" (resolved hex, not a var ref)
t.color["surface-raised"];          // "#f1f4ef"

// Numeric scales (RN points), plus the raw ramps for legacy 1:1 mappings:
const card = {
  borderRadius: radius.md,                    // 12
  padding: spacing.md,                        // 16
  backgroundColor: primitiveTokens.color["surface-50"], // "#ffffff"
};
```

The native target exposes:
- `themes` — `Record<name, { name, displayName, description, color }>` with all
  16 semantic colors resolved to hex (unresolved refs fail the build).
- `defaultTheme` / `theme(name)` — the default theme name and a throwing lookup.
- `primitiveTokens` — the raw scales a native runtime can use: `color` (the
  full ramp, for legacy 1:1 mappings) and `zindex` (numbers). `elevation` and
  `motion` are CSS-only (box-shadow / transition) with no RN equivalent, so they
  are deliberately **not** shipped here — use the CSS or TS target for those.
- `radius`, `spacing`, `fontSize`, `fontWeight` — numeric scales;
  `fontFamilies` — the raw family strings (informational for RN).

The contrast gate (`npm test`) covers the resolved values: a theme that breaks
WCAG AA fails the build, not just the CSS consumers.

> The package resolves subpaths via the `exports` field: Metro supports this
> on RN ≥ 0.73, plain Node ≥ 12.7. On an older bundler, import the file
> directly: `@woodshed/ds/dist/js/tokens.native.js`.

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
and the same CSS variables re-resolve. For React Native, use `theme("rust")` (the
exported `theme(name)` lookup) and feed its `.semantic.color` to NativeWind / your
style factory.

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
Every theme — `rust`, `brass`, `saxymofo`, plus the default `woodshed-green` — ships
component-showcase screenshots. They are built from a Storybook static export
(`storybook-static/`) and captured with a top-level headless browser (local only —
the expensive part of the pipeline). `showcase/` and `storybook-static/` are
gitignored and regenerated; the resulting PNGs live in `evidence/storybook/`.
Rosemary's recorder stays paused.

---

## Storybook

Storybook 11 (`@storybook/html-vite`, dev on `:6006`) lives in `.storybook/` +
`stories/`. It renders the **real compiled `dist/css/tokens.css`** — not a mock —
so what you see is what the package ships. `showcase/` and `storybook-static/` are
gitignored build artifacts: regenerate, never hand-edit.

```bash
npm run storybook        # dev server on :6006
npm run build-storybook  # → storybook-static/ (static export for evidence capture)
```

The **theme toolbar auto-discovers** every `tokens/themes/*.json`, so adding a
theme shows up in the toolbar with no config. A `?theme=<name>` query param forces
a theme for headless capture. Stories cover every component × variant, the 16
primitive ramps (77 chips), and the 16 semantic keys rendered live per theme;
evidence PNGs live in `evidence/storybook/`.

---

## Contrast gate (WCAG AA, at build time)

`bin/contrast.mjs` is a dependency-free checker (DESIGN_PRINCIPLES §1 / §4). It
resolves every auto-discovered theme's semantic `color` pairs against
`primitives.json` and asserts WCAG AA:

- **Text pairs** — `foreground` / `muted-foreground` on `canvas` / `surface` /
  `surface-raised`, every `*-foreground` on its solid `brand` / `accent` / `danger`
  / `warning` fill, and `brand-dark` (the link/heading shade) on the three tiers —
  must clear **4.5 : 1**. A breach is a **hard failure** (non-zero exit).
- **UI / large pairs** — `border` / `border-subtle` on the three tiers, plus
  `brand` (the link color) on the tiers — must clear **3 : 1**, **advisory only**:
  a hairline border or a link that only clears 3:1 (rust) is reported, not a
  build-break. `danger` / `warning` are solid *fills*, so only their
  `*-foreground` tokens are gated, not the fills.

It runs on every `npm run build` (a text breach aborts the build), as the `contrast`
script and as part of `npm test` (which also runs the `node --test` unit suite),
and is wired into `prepublishOnly` so a non-compliant theme can't
be published. Today all four themes pass with **0 text breaches**; a few
`border` / `border-subtle` and `brand` (rust) pairs fall in the 3–4.5 band and
surface as advisory warnings.

---

## Build & verify

```bash
npm run build          # node bin/build.mjs → regenerates dist/ (+ parity + contrast gate)
npm run clean          # rm -rf dist
npm run contrast       # node bin/contrast.mjs --check   (the WCAG AA gate alone)
npm test               # node --test unit suite, then the contrast gate
npm run prepublishOnly # build + contrast — the publish guard
```

The compiler is pure Node, no dependencies, `node >= 20.19` (Vite 8 / Storybook 11
floor). It:
- emits non-color primitives **once** on `:root` (skips `$`-prefixed meta keys),
- emits the default theme on `:root` and each variant under `[data-theme='…']`,
- re-points `radius`/`spacing` in the Tailwind preset to the shared primitive scales,
- projects each theme to its **color-only** surface for the TS target,
- strips `$`-prefixed meta keys from `primitiveTokens`,
- then runs the **contrast gate** and exits non-zero on any text breach.

`package.json` also declares `"sideEffects": ["**/*.css"]`, so a bundler can
tree-shake the JS token object while always keeping the CSS side-effect imports.

---

## Status & roadmap

- **Done.** Scaffold: `primitives.json` + **four** themes (`woodshed-green`
  default, plus `rust`, `brass`, `saxymofo`) + the three-target compiler + the
  build-time contrast gate + Storybook + this README + `package.json`. Default
  theme = **Woodshed Green** (sage brand, frost-blue accent) — the de-facto seed
  already shipped in the website and rosemary.
- **Next.** Wire the website as the first consumer (swap its inline `:root` for
  `dist/css/tokens.css`), then layer the Tailwind preset into `date-night`.
- **Later, separate phase.** Add NativeWind to `rosemary` and re-export its
  `lib/theme.js` through `@woodshed/ds/js/tokens`; migrate hardcoded colors. Then
  `date-night` (Next.js) adopts the Tailwind preset; `sourdough` (greenfield) adopts
  the package from the start.
