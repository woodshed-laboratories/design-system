# @woodshed/ds — Design System Principles & Patterns

Practical lessons from running a multi-consumer Radix-scales design system, tailored to `@woodshed/ds` (static HTML `website`, Next.js `date-night`, Qwik `saxymofo.dev`, React Native `rosemary`).

## 1. Token architecture & contrast invariants
- **Variable-step ramp discipline (50–900):** the ramp runs `50, 100, 200, 300, 400, 500, 600, 700, 800, 900` — not a fixed 12-step ladder, because bespoke hues don't need equal spacing at every octave. Keep step *roles* consistent across ramps: low steps (`50–300`) backgrounds/subtle surfaces, mid steps (`400–600`) borders/separators and solid interactive fills, high steps (`700–900`) text/high-contrast. Add **alpha** steps when translucent tints (`soft` buttons, subtle badges, hover washes) are needed over varied surfaces.
- **Automate WCAG AA checks on every theme:** in `bin/build.mjs` (or a `npm test` script), verify every auto-discovered `tokens/themes/*.json` against the gate's pair list. **Text pairs** — `foreground` / `muted-foreground` on `canvas` / `surface` / `surface-raised`, every `*-foreground` on its solid `brand` / `accent` / `danger` / `warning` fill, and `brand-dark` (the link/heading shade) on `canvas` / `surface` / `surface-raised` — must clear **≥4.5:1**, a **hard failure** (non-zero exit). **UI / large pairs** — `border` / `border-subtle` on the three tiers, plus `brand` (the link color) on the tiers — must clear **3:1** but are **advisory only**: a hairline border or a link that only clears 3:1 (rust) is reported, never a build-break. `danger` / `warning` are solid *fills*, not text-on-… pairs, so only their `*-foreground` tokens are gated (not the fills themselves, which sit low against light surfaces by design).
- **Color-only theming stays strict:** themes override only the semantic color mappings; spacing, typography, radius, elevation, and motion (`fast`/`normal`/`slow` durations + easings) stay shared on `:root`.
- **Zero hardcoded values:** components and stories use `--ds-*` / `ds-*` tokens exclusively — no raw hex/rgb, magic pixel spacing, or ad-hoc border radii. **Two documented exceptions** (see `stories/showcase.css` header): (1) **line widths** — `border` / `box-shadow` / `outline` widths have no token yet (the scale is color + spacing + radius + type), so a 1–4px hairline stays literal; (2) **fixed element dimensions** that aren't part of the spacing rhythm — the 96px ramp-label column and swatch/strip heights stay literal, since there's no token to reference and snapping would distort the fixed-size element.

## 2. Props over override selectors (consumer boundary)
- **Red flag in any consumer app:** styling a DS component via `className` or wrapper selectors that reach into its states or internals (`hover:`, `focus:`, `data-[state=…]:`, `[&_svg]:`, `[&>button]:`, `!important`, or targeting internal DS classes).
- **Rule:** consumers may pass plain outer layout classes (`mt-*`, `w-full`, flex/grid placement). Anything affecting visual appearance, tone, size, or state belongs in the DS as a first-class prop/variant (`variant`, `tone`, `size`, or slot) — never an app-side override.

## 3. Declarative, minimal-dependency, multi-runtime primitives
- **CSS-first + native platform primitives over heavy JS wrappers:** prefer semantic HTML + CSS (`<button>`, `<dialog>`, Popover API + CSS anchor positioning, `<details>`, static classes) over pulling in heavy `@radix-ui/react-*` stateful primitives. Because consumers span **static HTML, Next.js, Qwik, and React Native**, keeping the core token layer + CSS component styles framework-agnostic avoids lock-in and keeps bundles tiny.
- **Avoid imperative `.style` mutations:** drive states with classes or `data-*` attributes so strict CSP policies never break.
- **Build only what consumers actually use:** keep the prop API tight (variants/sizes/tones that real apps need) instead of speculative options. Compose molecules from small, single-purpose atoms.
- **Accessibility built in from day one:** keyboard navigation (Enter/Space/Escape/Arrow keys where relevant), always-visible focus rings (`focus-visible`), and `aria-label` on icon-only controls (`aria-hidden="true"` on decorative icons).

## 4. Packaging & exports hygiene
- Keep `package.json` `exports` explicit per target (`./css/tokens.css`, `./tailwind/preset`, `./js/tokens`, `./js/tokens.native` for CSS-free RN/Node consumers, and `./css/components.css` if shared CSS components graduate out of `stories/showcase.css`).
- Declare `"sideEffects": ["**/*.css"]` in `package.json` so consumer bundlers (Vite/Next/Qwik) never tree-shake token or component stylesheets.
- Keep `dist/` reproducible via `npm run build` and run build + contrast/token tests in `prepublishOnly`.

## 5. Storybook & QA discipline
- **Single source of truth:** keep component CSS shared between Storybook and headless screenshots (already good with `stories/showcase.css`; consider promoting it to `dist/css/components.css` once stable).
- **Test past the happy path:** every component story should cover all `variant × size × tone` combinations, interactive/disabled/focus states, **missing/empty slots**, and **long/unbroken text** across **all auto-discovered themes** (`woodshed-green`, `rust`, `brass`, `saxymofo`).
- **Automated a11y + visual verification:** pair Storybook with axe a11y checks and headless multi-theme screenshots so regressions are caught before consumer PRs.

## 6. Session context hygiene
- Don't re-read `bin/build.mjs`, `tokens/primitives.json`, `dist/css/tokens.css`, or theme JSONs in full on every turn — use `grep` + sliced reads (`offset`/`limit`) to keep context lean.
