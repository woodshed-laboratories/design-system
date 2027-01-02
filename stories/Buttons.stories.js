// Components / Buttons — the four semantic button variants.
// Native <button> (DESIGN_PRINCIPLES §3): focusable, keyboard-activatable, and it
// carries a real :focus-visible ring. Edge states (disabled / long text / focus)
// are their own stories per §5.
export default {
  title: "Components/Buttons",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description:
        "Four button variants, each a `brand`/`accent`/`surface`/`danger` + its matching " +
        "`*-foreground` pair. Native <button> so focus is visible and the control is " +
        "keyboard-activatable. Re-themes with the Theme toolbar.",
    },
  },
};

const btn = (variant, label) =>
  `<button type="button" class="btn btn-${variant}">${label}</button>`;
const row = (html) => `<div class="row">${html}</div>`;

export const All = {
  name: "All variants",
  render: () =>
    row(
      btn("primary", "Primary") +
        btn("accent", "Accent") +
        btn("ghost", "Ghost") +
        btn("danger", "Danger")
    ),
};

export const Primary = {
  name: "Primary (brand)",
  render: () => btn("primary", "Primary"),
};
export const Accent = {
  name: "Accent",
  render: () => btn("accent", "Accent"),
};
export const Ghost = {
  name: "Ghost (surface-raised)",
  render: () => btn("ghost", "Ghost"),
};
export const Danger = {
  name: "Danger (destructive)",
  render: () => btn("danger", "Delete"),
};

// ---- edge states (§5) ------------------------------------------------------

export const Disabled = {
  name: "Disabled",
  render: () =>
    row(
      btn("primary", "Primary").replace("<button", '<button disabled'),
      btn("accent", "Accent").replace("<button", '<button disabled'),
      btn("ghost", "Ghost").replace("<button", '<button disabled'),
      btn("danger", "Danger").replace("<button", '<button disabled')
    ),
};

export const Focus = {
  name: "Focus (keyboard)",
  render: () => {
    // A lone primary button; keyboard Tab / .focus() shows the :focus-visible ring.
    return `<div class="demo"><button type="button" class="btn btn-primary" autofocus>Primary</button>` +
      `<div class="stack"><p class="sb-meta">Tab in, or focus() it</p>` +
      `<p>Every variant shares one <code>:focus-visible</code> ring — never suppressed.</p></div></div>`;
  },
};

export const LongText = {
  name: "Long text",
  render: () =>
    row(
      btn("primary", "A deliberately long button label that should wrap gracefully") +
        btn("accent", "Equally long secondary label here")
    ),
};
