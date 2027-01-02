// @woodshed/ds — Storybook preview: theming + auto-discovered theme toolbar.
//
// Two things make this a *real* showcase of the token pipeline rather than a
// static screenshot:
//   1. The generated dist/css/tokens.css is imported so every var(--ds-color-*)
//      ref resolves, and the theme is switched by setting data-theme on <html>.
//   2. The Theme toolbar is auto-discovered from tokens/themes/*.json (Vite's
//      import.meta.glob) — adding a theme file needs zero config edits.
//
// A `?theme=<name>` query param overrides the toolbar value so headless-Chrome
// evidence can capture any story under any theme without a browser.

import "../dist/css/tokens.css";
import "../stories/showcase.css";

// --- auto-discover themes (mirror of bin/build.mjs + bin/showcase.mjs) --------
// Vite's glob is eager + JSON, so each value is the parsed module { default: obj }.
const mods = import.meta.glob("../tokens/themes/*.json", { eager: true });
const themes = Object.values(mods)
  .map((m) => (m && m.default ? m.default : m))
  .filter(Boolean)
  .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));

const themeItems = themes.length
  ? themes.map((t) => ({
      value: t.name,
      title: `${t.displayName || t.name}${t.default ? " (default)" : ""}`,
    }))
  : [{ value: "woodshed-green", title: "Woodshed Green (default)" }];

const DEFAULT_THEME = (themes.find((t) => t.default) ||
  themes.find((t) => t.name === "woodshed-green") ||
  themes[0])?.name || "woodshed-green";

// A `?theme=` query wins (used by headless screenshots); else the toolbar global.
function resolveTheme(context) {
  const q = new URLSearchParams(window.location.search).get("theme");
  if (q) return q;
  return context?.globals?.theme || DEFAULT_THEME;
}

/** @type { import('@storybook/html-vite').PreviewConfig } */
const config = {
  parameters: {
    layout: "padded",
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    options: {
      storySort: {
        order: ["Overview", "Tokens", "Scales", "Components", /^.*$/],
      },
    },
  },
  globalTypes: {
    theme: {
      name: "Theme",
      description: "data-theme on <html> — auto-discovered from tokens/themes/*.json",
      defaultValue: DEFAULT_THEME,
      toolbar: {
        icon: "paintbrush",
        items: themeItems,
        dynamicTitle: true,
      },
    },
  },
  // Apply the active theme to <html> BEFORE the story renders so every
  // var(--ds-color-*) resolves against the right [data-theme] block.
  decorators: [
    (story, context) => {
      const t = resolveTheme(context);
      document.documentElement.dataset.theme = t;
      return story();
    },
  ],
};
export default config;
