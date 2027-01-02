// Scales — every raw color ramp (theme-independent; they live on :root).
// Returns an HTML string (the pattern the other component stories use) so the
// headless capture renders deterministically; the tokens story returns a node
// because it needs getComputedStyle per swatch.
import { ramps } from "./_lib.js";

export default {
  title: "Scales/Ramps",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description:
        "The raw color ramps that feed the semantic layer. They are shared on `:root` " +
        "(color-independent), so they are identical across themes — only the 16 semantic " +
        "overrides change per `data-theme`. The synthesized `on` ramp holds the foreground " +
        "tokens (on-800 / on-900).",
    },
  },
};

export const All = {
  name: "All ramps",
  render: () => {
    const rows = ramps
      .map((r) => {
        const chips = r.steps
          .map(
            ([step, hex]) =>
              `<span class="chip" style="background:var(--ds-color-${r.name}-${step});" title="${r.name}-${step} ${hex}"></span>`
          )
          .join("");
        return `<div class="ramp"><span class="name">${r.name}</span><span class="strip">${chips}</span></div>`;
      })
      .join("");
    return `<div class="ramps">${rows}</div>`;
  },
};
