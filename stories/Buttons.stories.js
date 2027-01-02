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

const disabled = (variant, label) =>
  btn(variant, label).replace("<button", '<button disabled');

export const Disabled = {
  name: "Disabled",
  render: () =>
    row(
      disabled("primary", "Primary") +
        disabled("accent", "Accent") +
        disabled("ghost", "Ghost") +
        disabled("danger", "Danger")
    ),
};

export const Focus = {
  name: "Focus (keyboard)",
  render: () => {
    // A lone primary button, wrapped in a .row (flex, align-items:center) so it
    // renders at natural width instead of stretching to fill the .demo grid cell.
    // A keyboard Tab / .focus() shows the one shared :focus-visible ring; the
    // `autofocus` attribute doesn't fire when the markup is injected via innerHTML,
    // so play() drives the focus the way a real keyboard user would.
    return `<div class="demo"><div class="row"><button type="button" class="btn btn-primary" id="focus-btn">Primary</button></div>` +
      `<div class="stack"><p class="sb-meta">Tab in, or focus() it</p>` +
      `<p>Every variant shares one <code>:focus-visible</code> ring — never suppressed.</p></div></div>`;
  },
  // Mirror a keyboard user: move focus to the button so the shared ring is shown.
  // Programmatic .focus() with no prior pointer event triggers :focus-visible on a
  // native <button>, which is exactly the ring we want the video to capture.
  play: async () => {
    const btn = document.getElementById("focus-btn");
    if (btn) btn.focus();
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
