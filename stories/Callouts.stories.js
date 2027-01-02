// Components / Callouts — warning + danger, plus the brand link.
export default {
  title: "Components/Callouts",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description:
        "Warning and danger callouts (border + surface-raised background), and the brand link " +
        "inline in body copy. Each re-themes with the Theme toolbar.",
    },
  },
};

export const Warning = {
  name: "Warning",
  render: () =>
    `<div class="callout callout-warning">⚠ Heads up — this callout's border uses the <code>warning</code> token.</div>`,
};

export const Danger = {
  name: "Danger",
  render: () =>
    `<div class="callout callout-danger">⛔ This callout's border uses the <code>danger</code> token.</div>`,
};

export const Link = {
  name: "Brand link",
  render: () =>
    `<p>Body copy with a <span class="link">brand link</span> sitting inline in muted-foreground.</p>`,
};
