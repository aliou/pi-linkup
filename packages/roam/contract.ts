import {
	admin,
	arr,
	bool,
	editor,
	type IdOf,
	int,
	method,
	nul,
	obj,
	oneOf,
	opt,
	str,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { AgentTools, MANAGE } from "@earendil-works/pi-roam/v1/harness";
import { AttemptId, flowOf } from "@earendil-works/pi-roam/v1/auth";
import { messages } from "./messages.ts";
import { linkupPlugin } from "./plugin.ts";

export { messages };

export const LINKUP_TOOLS = ["search", "answer", "fetch"] as const;

export type LinkupTool = (typeof LINKUP_TOOLS)[number];

export const LINKUP_SWITCHES = [...LINKUP_TOOLS, MANAGE] as const;

export type LinkupSwitch = (typeof LINKUP_SWITCHES)[number];

export const Disabled = arr(oneOf(...LINKUP_SWITCHES));

export const DEFAULT_MAX_LINES = 2000;

export const DEFAULT_MAX_BYTES = 50 * 1024;

export const MaxLines = int({ min: 100, max: 100_000 });

export const MaxBytes = int({ min: 4 * 1024, max: 10 * 1024 * 1024 });

const VALUES_FIELDS = { maxLines: opt(MaxLines), maxBytes: opt(MaxBytes) };

export const LinkupWebKind = linkupPlugin.thing("web", {
	implements: AgentTools,
	version: 1,
	make: { atLeast: { people: editor, agents: admin } },
	override: true,
	state: { disabled: Disabled, maxLines: MaxLines, maxBytes: MaxBytes },
	methods: {
		switchTool: method(obj({ tool: oneOf(...LINKUP_SWITCHES), on: bool() }), Disabled),
		configure: method(obj(VALUES_FIELDS), obj({ maxLines: MaxLines, maxBytes: MaxBytes })),
	},
	ticks: {
		read: {
			label: messages.message("tickWebRead"),
			gives: ["disabled", "maxLines", "maxBytes"],
			atLeast: viewer,
		},
		use: { label: messages.message("tickWebUse"), for: "agents", gives: ["read"], atLeast: viewer },
		edit: {
			label: messages.message("tickWebEdit"),
			gives: ["read", "switchTool", "configure"],
			atLeast: { people: editor, agents: admin },
		},
	},
	input: obj({ disabled: Disabled, ...VALUES_FIELDS }),
	seed: {
		name: "Linkup",
		input: { disabled: [], maxLines: DEFAULT_MAX_LINES, maxBytes: DEFAULT_MAX_BYTES },
	},
});

export type LinkupWebId = IdOf<typeof LinkupWebKind>;

export const LinkupConnectionKind = linkupPlugin.thing("connection", {
	version: 1,
	seed: { name: "Linkup", input: {} },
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

export const API_KEY = "api_key";
