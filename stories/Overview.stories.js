// Overview — a short landing story that renders a live snapshot under the active
// theme, so the sidebar's first thing a viewer sees is the house style itself.
export default {
  title: "Overview",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description:
        "@woodshed/ds is a Radix-Scales–inspired token pipeline: one semantic token source " +
        "compiled per target (static CSS, a Tailwind preset, a typed JS/TS object). " +
        "Theme it with the toolbar — the 16 semantic keys re-resolve instantly.",
    },
  },
};

export const House = {
  name: "Live snapshot",
  parameters: { layout: "padded" },
  render: () =>
    `<div class="demo">
      <div class="card">
        <h3>Woodshed house style</h3>
        <p>One semantic surface, four themes. Body copy in muted-foreground over a surface card, a brand link inline, and a button row.</p>
        <div class="row">
          <span class="btn btn-primary">Primary</span>
          <span class="btn btn-accent">Accent</span>
          <span class="btn btn-ghost">Ghost</span>
          <span class="btn btn-danger">Delete</span>
        </div>
        <div class="mt callout callout-warning">⚠ Every color here is a --ds-color-* var — switch the Theme to re-theme the whole thing.</div>
      </div>
      <div class="card raised">
        <h3>Raised + danger</h3>
        <p>surface-raised background, a border, and the danger / danger-foreground pair for destructive actions.</p>
        <div class="row"><span class="btn btn-danger">Delete</span><span class="btn btn-primary">Confirm</span></div>
      </div>
    </div>`,
};
