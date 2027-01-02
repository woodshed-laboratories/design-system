// Components / Cards — surface vs. raised, each with a button row + callout.
export default {
  title: "Components/Cards",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description:
        "Surface card (elevation-sm shadow) and a raised card (surface-raised). Each carries a " +
        "muted-foreground body, a border, and a button row, so the full semantic surface reads " +
        "at once under any theme.",
    },
  },
};

const buttons =
  `<div class="row">` +
  `<button type="button" class="btn btn-primary">Primary</button>` +
  `<button type="button" class="btn btn-accent">Accent</button>` +
  `<button type="button" class="btn btn-ghost">Ghost</button>` +
  `</div>`;

export const Surface = {
  name: "Surface",
  render: () =>
    `<div class="card">
      <h3>Surface card</h3>
      <p>Body copy in muted-foreground over a surface card, with a border and an elevation-sm shadow. A <span class="link">brand link</span> sits inline.</p>
      ${buttons}
      <div class="mt callout callout-warning">⚠ Warning callout — border uses the warning token.</div>
    </div>`,
};

export const Raised = {
  name: "Raised (surface-raised)",
  render: () =>
    `<div class="card raised">
      <h3>Raised surface + danger</h3>
      <p>Sits on surface-raised. The danger button carries the danger / danger-foreground pair for destructive actions.</p>
      <div class="row"><button type="button" class="btn btn-danger">Delete</button><button type="button" class="btn btn-primary">Confirm</button></div>
    </div>`,
};

export const SideBySide = {
  name: "Both",
  parameters: { layout: "padded" },
  render: () =>
    `<div class="demo">
      <div class="card">
        <h3>Surface card</h3>
        <p>Body copy in muted-foreground over a surface card, with a border and an elevation-sm shadow. A <span class="link">brand link</span> sits inline.</p>
        ${buttons}
        <div class="mt callout callout-warning">⚠ Warning callout — border uses the warning token.</div>
      </div>
      <div class="card raised">
        <h3>Raised surface + danger</h3>
        <p>Sits on surface-raised. The danger button carries the danger / danger-foreground pair for destructive actions.</p>
        <div class="row"><button type="button" class="btn btn-danger">Delete</button><button type="button" class="btn btn-primary">Confirm</button></div>
      </div>
    </div>`,
};
