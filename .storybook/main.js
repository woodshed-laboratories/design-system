// @woodshed/ds — Storybook config (Storybook 11, html-vite renderer)
//
// html-vite is the framework-agnostic renderer: the design system is a token
// pipeline (CSS vars + a Tailwind preset + a typed JS object), NOT a React
// component library, so stories are plain HTML that consume the generated
// dist/css/tokens.css through the --ds-color-* namespace.
//
// The theme toolbar is AUTO-DISCOVERED from tokens/themes/*.json in preview.js,
// so adding a theme needs ZERO edits here — matching the build's zero-edit
// contract (bin/build.mjs readdirSyncs the same dir).
/** @type { import('@storybook/html-vite').StorybookConfig } */
const config = {
  stories: ["../stories/**/*.stories.@(js|ts|mdx)"],
  framework: {
    name: "@storybook/html-vite",
    options: {},
  },
  addons: [],
};
export default config;
