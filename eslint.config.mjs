import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",

    // Code produit par Prisma, plus la glue WebAssembly recopiée depuis
    // `@prisma/client` : rien n'y est écrit à la main, et l'analyser ne
    // signalerait que des choix de générateur qu'on ne peut pas corriger.
    "src/generated/**",
    ".open-next/**",
  ]),
]);

export default eslintConfig;
