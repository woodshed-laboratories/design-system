// Components / Buttons — the four semantic button variants.
export default {
  title: "Components/Buttons",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description:
        "Four button variants, each a `brand`/`accent`/`surface`/`danger` + its matching " +
        "`*-foreground` pair. Re-themes with the Theme toolbar.",
    },
  },
};

const row = (html) => `<div class="row">${html}</div>`;

export const All = {
  name: "All variants",
  render: () =>
    row(
      `<span class="btn btn-primary">Primary</span>` +
        `<span class="btn btn-accent">Accent</span>` +
        `<span class="btn btn-ghost">Ghost</span>` +
        `<span class="btn btn-danger">Danger</span>`
    ),
};

export const Primary = {
  name: "Primary (brand)",
  render: () => `<span class="btn btn-primary">Primary</span>`,
};
export const Accent = {
  name: "Accent",
  render: () => `<span class="btn btn-accent">Accent</span>`,
};
export const Ghost = {
  name: "Ghost (surface-raised)",
  render: () => `<span class="btn btn-ghost">Ghost</span>`,
};
export const Danger = {
  name: "Danger (destructive)",
  render: () => `<span class="btn btn-danger">Delete</span>`,
};
