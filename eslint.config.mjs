// From pos-business ee9e134, changed for the admin: react/no-danger is an error
// (EATINSTA_M2A_INSIGHTS_PLAN m4: no raw HTML from a phone's names); keep the rest in step.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: { "react/no-danger": "error" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Node-only dev scripts: CommonJS is correct for them, and the
    // TypeScript/React rulesets here do not apply.
    "docs/**/*.js",
  ]),
]);

export default eslintConfig;
