import type { IdOf } from "@earendil-works/pi-roam/v1";
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { linkupPlugin } from "./plugin.ts";

export { messages } from "./messages.ts";

/** The Linkup tools' switches, in the order Settings shows them. */
export const LINKUP_SWITCHES = ["search", "answer", "fetch"] as const;

/** The Linkup tools: one switch per tool; Use gives the agents those switched on. */
export const LinkupWebToolsKind = linkupPlugin.thing("web", toolSwitches(LINKUP_SWITCHES, "Linkup Web"));

/** A Linkup web tools thing's id. */
export type LinkupWebToolsId = IdOf<typeof LinkupWebToolsKind>;
