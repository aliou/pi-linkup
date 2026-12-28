import { defineConfig } from "tsdown";

export default defineConfig({
	entry: { core: "build-core.ts" },
	outDir: "dist",
	format: "esm",
	dts: { eager: true },
	tsconfig: "../../tsconfig.json",
	deps: {
		alwaysBundle: [/^@aliou\//],
		neverBundle: [/^@earendil-works\/pi-roam/],
	},
	outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
});
