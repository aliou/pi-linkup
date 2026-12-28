import { LinkupClient } from "@aliou/linkup-client";
import { loadLinkupConfig } from "./config";
import { getLinkupApiKey } from "./env";

export async function getClient(): Promise<LinkupClient> {
  const loader = await loadLinkupConfig();
  const { proxyUrl } = loader.getConfig();
  return new LinkupClient(proxyUrl ? "" : getLinkupApiKey(), proxyUrl);
}
