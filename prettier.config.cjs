/**
 * @see https://prettier.io/docs/configuration
 * @type {import("prettier").Config}
 */
// eslint-disable-next-line no-undef
module.exports = {
  organizeImportsSkipDestructiveCodeActions: true,
  tailwindFunctions: ["cn"],
  tailwindStylesheet: "./src/renderer/src/globals.css",
  plugins: ["prettier-plugin-organize-imports", "prettier-plugin-tailwindcss"],
};
