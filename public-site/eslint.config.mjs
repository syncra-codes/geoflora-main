import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

export default defineConfig([
  ...next,
  ...typescript,
  {
    rules: {
      "no-console": "error",
      "no-alert": "error",
    },
  },
  globalIgnores([".next/**", "next-env.d.ts"]),
]);
