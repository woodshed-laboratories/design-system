// @woodshed/ds — shared story helpers. Mirrors bin/showcase.mjs's lookup so the
// Storybook and the screenshot pipeline resolve tokens identically.
import primitives from "../tokens/primitives.json";
import woodshedGreen from "../tokens/themes/woodshed-green.json";
// Auto-discover every theme JSON (Vite glob, same source the build consumes) so a
// new theme flows into the stories unedited; sorted by name for stable render.
const _themeModules = import.meta.glob("../tokens/themes/*.json", { eager: true });
export const THEMES = Object.values(_themeModules)
  .map((m) => m.default)
  .sort((a, b) => a.name.localeCompare(b.name));

// flat "ramp-step" (and top-level on-*) -> hex, in source order
export const flat = {};
for (const [k, v] of Object.entries(primitives.color || {})) {
  if (typeof v === "string") flat[k] = v;
  else for (const [s, h] of Object.entries(v)) flat[`${k}-${s}`] = h;
}

// the 16 semantic color keys (order = the default theme's semantic.color order;
// every theme carries the same key set, only the values differ)
export const SEMANTIC = Object.keys(woodshedGreen.semantic.color || {});

// raw ramps: primitives.json stores every ramp FLAT as `name-NNN` color keys
// (green-50, rust-500, on-900, …), so group by the prefix before the first "-".
// Prefix order follows source order; within a ramp, steps sort by natural order
// (numeric suffix ascending, any non-numeric suffix like `amber-bg` last).
// These live on :root, so they're identical across themes.
function groupRamps(color) {
  const byPrefix = new Map();
  for (const [key, hex] of Object.entries(color || {})) {
    const at = key.indexOf("-");
    const prefix = at === -1 ? key : key.slice(0, at);
    const suffix = at === -1 ? "" : key.slice(at + 1);
    if (!byPrefix.has(prefix)) byPrefix.set(prefix, []);
    byPrefix.get(prefix).push([suffix, hex]);
  }
  const bySuffix = (a, b) => {
    const na = Number(a[0]);
    const nb = Number(b[0]);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return String(a[0]).localeCompare(String(b[0]));
  };
  return [...byPrefix.entries()].map(([name, steps]) => ({
    name,
    steps: [...steps].sort(bySuffix),
  }));
}
export const ramps = groupRamps(primitives.color);

// Read a swatch's RESOLVED color under the active theme. getComputedStyle on a
// standard property (background-color) always yields a concrete value, unlike
// reading a custom property (which may return the unresolved var() ref).
export function swatchColor(el) {
  const bc = getComputedStyle(el).backgroundColor;
  return bc && bc !== "rgba(0, 0, 0, 0)" ? bc : "—";
}
