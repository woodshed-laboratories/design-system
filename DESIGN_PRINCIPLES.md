# @woodshed/ds — Design System Principles & Patterns

Practical lessons from running a multi-consumer Radix-scales design system, tailored to `@woodshed/ds` (static HTML `website`, Next.js `date-night`, Qwik `saxymofo.dev`, React Native `rosemary`).

## 1. Token architecture & contrast invariants
- **Radix 12-step semantic discipline:** keep step roles consistent across every ramp — `1–3` backgrounds/subtle surfaces, `4–6` borders/separators, `7–9` solid fills/interactive states, `10–12` text/high-contrast. Add **alpha** steps when translucent tints (`soft` buttons, subtle badges, hover washes) are needed over varied surfaces.
- **Automate WCAG AA checks on every theme:** in `bin/build.mjs` (or a `npm test` script), verify every auto-discovered `tokens/themes/*.json` meets **≥4.5:1** for normal text (`foreground` / `muted-foreground` on `canvas` / `surface`, and `on-*` foregrounds on solid `brand` / `accent` / `danger` / `warning` fills) and **≥3:1** for UI borders/large text. Catching a bad contrast pair at build time is far cheaper than eyeballing screenshots.
- **Color-only theming stays strict:** themes override only the semantic color mappings; spacing, typography, radius, elevation, and motion (`fast`/`normal`/`slow` durations + easings) stay shared on `:root`.
- **Zero hardcoded values:** components and stories use `--ds-*` / `ds-*` tokens exclusively — no raw hex/rgb, magic pixel spacing, or ad-hoc border radii.

## 2. Props over override selectors (consumer boundary)
- **Red flag in any consumer app:** styling a DS component via `className` or wrapper selectors that reach into its states or internals (`hover:`, `focus:`, `data-[state=…]:`, `[&_svg]:`, `[&>button]:`, `!important`, or targeting internal DS classes).
- **Rule:** consumers may pass plain outer layout classes (`mt-*`, `w-full`, flex/grid placement). Anything affecting visual appearance, tone, size, or state belongs in the DS as a first-class prop/variant (`variant`, `tone`, `size`, or slot) — never an app-side override.

## 3. Declarative, minimal-dependency, multi-runtime primitives
- **CSS-first + native platform primitives over heavy JS wrappers:** prefer semantic HTML + CSS (`<button>`, `<dialog>`, Popover API + CSS anchor positioning, `<details>`, static classes) over pulling in heavy `@radix-ui/react-*` stateful primitives. Because consumers span **static HTML, Next.js, Qwik, and React Native**, keeping the core token layer + CSS component styles framework-agnostic avoids lock-in and keeps bundles tiny.
- **Avoid imperative `.style` mutations:** drive states with classes or `data-*` attributes so strict CSP policies never break.
- **Build only what consumers actually use:** keep the prop API tight (variants/sizes/tones that real apps need) instead of speculative options. Compose molecules from small, single-purpose atoms.
- **Accessibility built in from day one:** keyboard navigation (Enter/Space/Escape/Arrow keys where relevant), always-visible focus rings (`focus-visible`), and `aria-label` on icon-only controls (`aria-hidden="true"` on decorative icons).

## 4. Packaging & exports hygiene
- Keep `package.json` `exports` explicit per target (`./css/tokens.css`, `./tailwind/preset`, `./js/tokens`, and `./css/components.css` if shared CSS components graduate out of `stories/showcase.css`).
- Declare `"sideEffects": ["**/*.css"]` in `package.json` so consumer bundlers (Vite/Next/Qwik) never tree-shake token or component stylesheets.
- Keep `dist/` reproducible via `npm run build` and run build + contrast/token tests in `prepublishOnly`.

## 5. Storybook & QA discipline
- **Single source of truth:** keep component CSS shared between Storybook and headless screenshots (already good with `stories/showcase.css`; consider promoting it to `dist/css/components.css` once stable).
- **Test past the happy path:** every component story should cover all `variant × size × tone` combinations, interactive/disabled/focus states, **missing/empty slots**, and **long/unbroken text** across **all auto-discovered themes** (`woodshed-green`, `rust`, `brass`, `saxymofo`).
- **Automated a11y + visual verification:** pair Storybook with axe a11y checks and headless multi-theme screenshots so regressions are caught before consumer PRs.

## 6. Session context hygiene
- Don't re-read `bin/build.mjs`, `tokens/primitives.json`, `dist/css/tokens.css`, or theme JSONs in full on every turn — use `grep` + sliced reads (`offset`/`limit`) to keep context lean.
