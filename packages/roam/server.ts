import { allow, constant, defineFacet, deny, forbidden, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { LINKUP_SWITCHES, LinkupWebToolsKind } from "./contract.ts";
import { Linkup } from "./own.ts";
import { linkupPlugin } from "./plugin.ts";

const NOT_CONFIGURED = "linkup: no connection is configured: sign in with an API key or set a proxy";

const WebSwitches = linkupPlugin.thingValue(LinkupWebToolsKind, "switches", switchesValue(LINKUP_SWITCHES));

export default defineFacet((host) => {
	serveToolSwitches(host, LinkupWebToolsKind, LINKUP_SWITCHES, WebSwitches);
	host.serve(
		Linkup,
		(_params, _principal, _admission, _self) => ({
			search: async () => {
				throw forbidden(NOT_CONFIGURED);
			},
			answer: async () => {
				throw forbidden(NOT_CONFIGURED);
			},
			fetch: async () => {
				throw forbidden(NOT_CONFIGURED);
			},
		}),
		{ admit: workerOnly },
	);
});

/** Admits a session's worker with its session; anyone else is denied: the Linkup calls are the agents'. */
function workerOnly(_params: object, principal: PiRoamPrincipal) {
	return constant(
		principal.kind === "worker" ? allow({ session: principal.session }) : deny("linkup: a session's agents only"),
	);
}
