import { defineConfig } from "tsdown";

export default defineConfig({
  entry: [
    "src/extensions/web-search/index.ts",
    "src/extensions/web-answer/index.ts",
    "src/extensions/web-fetch/index.ts",
    "src/extensions/command-balance/index.ts",
    "src/extensions/command-settings/index.ts",
  ],
  format: "esm",
  tsconfig: "../../tsconfig.json",
  deps: { alwaysBundle: [/^@aliou\/pi-linkup-core/] },
  outExtensions: () => ({ js: ".js" }),
});
