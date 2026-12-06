// @ts-check
import eslintReact from "@eslint-react/eslint-plugin";
import eslint from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import eslintConfigPrettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: ["out/**", "dist/**", "drizzle/**"],
  },
  eslint.configs.recommended,
  {
    rules: {
      curly: ["error", "all"],
      "no-console": "error",
    },
  },
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          fixStyle: "inline-type-imports",
          prefer: "type-imports",
        },
      ],
      "@typescript-eslint/require-await": "off",
    },
  },
  {
    plugins: {
      "@stylistic": stylistic,
    },
    rules: {
      "@stylistic/padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: "return" },
        { blankLine: "always", prev: "directive", next: "*" },
        { blankLine: "never", prev: "directive", next: "directive" },
        { blankLine: "always", prev: "import", next: "*" },
        { blankLine: "never", prev: "import", next: "import" },
      ],
      "@stylistic/spaced-comment": "error",
      "@stylistic/jsx-self-closing-comp": "error",
    },
  },
  {
    files: ["src/main/**", "src/preload/**", "*.config.{ts,mts,mjs}"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["src/renderer/**"],
    languageOptions: { globals: globals.browser },
  },
  // Includes the React Compiler diagnostics rules
  reactHooks.configs.flat.recommended,
  eslintReact.configs["strict-type-checked"],
  eslintReact.configs["disable-conflict-eslint-plugin-react-hooks"],
  {
    rules: {
      // The React Compiler memoizes context values automatically
      "@eslint-react/no-unstable-context-value": "off",
    },
  },
  {
    files: ["**/*.{js,cjs,mjs}"],
    extends: [
      tseslint.configs.disableTypeChecked,
      eslintReact.configs["disable-type-checked"],
    ],
  },
  eslintConfigPrettier,
);
