import { validateProxyUrl } from "@aliou/linkup-client";
import { ConfigLoader } from "@aliou/pi-utils-settings";
import type { ToolExposure } from "@earendil-works/pi-coding-agent";
import {
  compile,
  map,
  obj,
  oneOf,
  opt,
  type Static,
  str,
} from "@earendil-works/pi-schema";

export const TOOL_EXPOSURES = [
  "direct",
  "model-only",
  "codemode",
  "deferred",
  "hidden",
] as const satisfies ToolExposure[];

export const exposureSchema = oneOf(TOOL_EXPOSURES);

export const linkupConfigSchema = obj({
  toolExposure: opt(map(exposureSchema)),
  proxyUrl: opt(str()),
});

export type LinkupConfig = Required<Static<typeof linkupConfigSchema>>;

export const linkupConfigCheck = compile(linkupConfigSchema);

export async function loadLinkupConfig() {
  const defaults: LinkupConfig = { toolExposure: {}, proxyUrl: "" };
  const loader = new ConfigLoader<Partial<LinkupConfig>, LinkupConfig>(
    "linkup",
    defaults,
    {
      scopes: ["global"],
      afterMerge: (config) => {
        if (typeof config.proxyUrl !== "string")
          throw new Error("proxyUrl must be a string.");
        const error = validateProxyUrl(config.proxyUrl);
        if (error !== null) throw new Error(error);
        return {
          ...(linkupConfigCheck.check(config) ? config : defaults),
          proxyUrl: config.proxyUrl.trim().replace(/\/+$/, ""),
        };
      },
    },
  );
  await loader.load();
  return loader;
}

export async function getToolExposure(name: string): Promise<ToolExposure> {
  const loader = await loadLinkupConfig();
  return loader.getConfig().toolExposure[name] ?? "direct";
}
