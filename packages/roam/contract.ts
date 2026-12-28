import { admin, bool, type IdOf, method, nul, obj, str, union, viewer } from "@earendil-works/pi-roam/v1";
import { AttemptId, flowOf } from "@earendil-works/pi-roam/v1/auth";
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { messages } from "./messages.ts";
import { linkupPlugin } from "./plugin.ts";

export { messages };

export const LINKUP_SWITCHES = ["search", "answer", "fetch"] as const;

export const LinkupWebToolsKind = linkupPlugin.thing("web", toolSwitches(LINKUP_SWITCHES, "Linkup Web"));

export type LinkupWebToolsId = IdOf<typeof LinkupWebToolsKind>;

export const LinkupConnectionKind = linkupPlugin.thing("connection", {
	version: 1,
	seed: { name: "Linkup connection", input: {} },
	input: obj({}),
	state: {
		signedIn: bool(),
		account: union([str(), nul()]),
		proxy: union([str(), nul()]),
	},
	methods: {
		signIn: method(obj({ attempt: AttemptId }), nul()),
		signOut: method(obj({}), nul()),
		setProxy: method(obj({ proxy: union([str(), nul()]) }), union([str(), nul()])),
	},
	ticks: {
		read: {
			label: messages.message("tickConnectionRead"),
			gives: ["signedIn", "account", "proxy"],
			atLeast: viewer,
		},
		use: { label: messages.message("tickConnectionUse"), for: "agents", gives: ["read"], atLeast: viewer },
		manage: {
			label: messages.message("tickConnectionManage"),
			gives: ["read", "signIn", "signOut", "setProxy"],
			atLeast: { people: admin, agents: admin },
		},
	},
});

export type LinkupConnectionId = IdOf<typeof LinkupConnectionKind>;

export const LINKUP_FLOW = flowOf(LinkupConnectionKind);

/** The connection's one sign-in method: an API key. */
export const API_KEY = "api_key";
