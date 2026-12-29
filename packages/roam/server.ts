import {
	allow,
	bool,
	constant,
	defineFacet,
	deny,
	forbidden,
	type Ctx,
	type FacetHost,
	invalid,
	method,
	nul,
	obj,
	PersonId,
	type PiRoamPrincipal,
	ThingId,
	type KeyedHandle,
	type SingletonHandle,
	type Static,
	str,
	union,
	uuidv7,
} from "@earendil-works/pi-roam/v1";
import { AttemptId } from "@earendil-works/pi-roam/v1/auth";
import { CredentialFlows, CredentialSignIns } from "@earendil-works/pi-roam/v1/server/auth";
import { OneThing, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import type { LinkupSearchResponse, LinkupSourcedAnswerResponse } from "./dist/core.js";
import { LinkupClient, validateProxyUrl } from "./dist/core.js";
import { linkupFlow } from "./connection.ts";
import {
	API_KEY,
	DEFAULT_MAX_BYTES,
	DEFAULT_MAX_LINES,
	Disabled,
	MaxBytes,
	MaxLines,
	LINKUP_FLOW,
	LINKUP_SWITCHES,
	LinkupConnectionKind,
	LinkupWebKind,
	type LinkupSwitch,
} from "./contract.ts";
import {
	AnswerArgs,
	AnswerAnswer,
	FetchArgs,
	FetchAnswer,
	Linkup,
	ReadAnswer,
	SearchArgs,
	SearchAnswer,
} from "./own.ts";
import { linkupPlugin } from "./plugin.ts";

const NOT_CONFIGURED = "linkup: no connection is configured: sign in with an API key or set a proxy";
const NOT_THE_AGENTS = "linkup: only a session's agents call Linkup";

type WebValues = {
	readonly disabled: LinkupSwitch[];
	readonly maxLines: number;
	readonly maxBytes: number;
};

const WebValue = linkupPlugin.thingValue(LinkupWebKind, "values", {
	version: 1,
	schema: obj({ disabled: Disabled, maxLines: MaxLines, maxBytes: MaxBytes }),
	empty: { disabled: [], maxLines: DEFAULT_MAX_LINES, maxBytes: DEFAULT_MAX_BYTES },
});

const ConnectionStoreState = obj({
	signedIn: bool(),
	account: union([str(), nul()]),
	proxy: union([str(), nul()]),
});

export const ConnectionStore = linkupPlugin.local("connection-store", {
	version: 1,
	params: {},
	members: {
		signedIn: bool(),
		account: union([str(), nul()]),
		proxy: union([str(), nul()]),
		search: method(SearchArgs, SearchAnswer),
		answer: method(AnswerArgs, AnswerAnswer),
		fetch: method(FetchArgs, FetchAnswer),
		read: method(obj({ token: str({ min: 1 }) }), ReadAnswer),
		signIn: method(obj({ thing: ThingId, person: PersonId, attempt: AttemptId }), nul()),
		signOut: method(obj({ thing: ThingId }), nul()),
		setProxy: method(obj({ thing: ThingId, proxy: union([str(), nul()]) }), union([str(), nul()])),
	},
});

type KeptValue = Static<typeof KeptSchema>;

const KeptSchema = obj({
	signedIn: bool(),
	account: union([str(), nul()]),
	proxy: union([str(), nul()]),
	credential: union([obj({ token: str() }), nul()]),
});

const Kept = linkupPlugin.document("connection-state", {
	schema: KeptSchema,
	version: 1,
	initial: () => ({ signedIn: false, account: null, proxy: null, credential: null }),
	persist: true,
	checkpointWhen: () => true,
});

const Spills = linkupPlugin.document("page-spills", {
	schema: obj({ markdown: str() }),
	version: 1,
	initial: () => ({ markdown: "" }),
	keyed: true,
});

export default defineFacet((host, self) => {
	serveWeb(host);
	self.contribute(CredentialFlows, [linkupFlow()]);
	serveConnection(host);
	host.serve(
		Linkup,
		(_params, principal, _admission, self) => {
			const store = self.get(ConnectionStore, {});
			if (principal.kind !== "worker") {
				return {
					search: () => {
						throw forbidden(NOT_THE_AGENTS);
					},
					answer: () => {
						throw forbidden(NOT_THE_AGENTS);
					},
					fetch: () => {
						throw forbidden(NOT_THE_AGENTS);
					},
					read: (args, ctx) => store.read(args, ctx),
				};
			}
			return {
				search: (args, ctx) => store.search(args, ctx),
				answer: (args, ctx) => store.answer(args, ctx),
				fetch: (args, ctx) => store.fetch(args, ctx),
				read: (args, ctx) => store.read(args, ctx),
			};
		},
		{ admit: workerOnly },
	);
	host.serve(ConnectionStore, (_params, self) => {
		const kept = self.document(Kept as never) as SingletonHandle<KeptValue>;
		const spills = self.document(Spills as never) as KeyedHandle<{ markdown: string }, string>;
		const secrets = self.get(Secrets, {});
		const one = self.get(OneThing, { kind: LinkupConnectionKind.name });

		const connect = async (ctx: Ctx<PiRoamPrincipal>): Promise<LinkupClient> => {
			const now = kept.value;
			if (now.proxy !== null) return new LinkupClient("", now.proxy);
			if (now.credential === null) throw forbidden(NOT_CONFIGURED);
			const value = await secrets.get({ thing: one.thing.value, token: now.credential.token }, ctx);
			return new LinkupClient(new TextDecoder().decode(value));
		};
		return {
			signedIn: self.derive([kept], ([now]) => now.signedIn),
			account: self.derive([kept], ([now]) => now.account),
			proxy: self.derive([kept], ([now]) => now.proxy),
			search: async (args, ctx) => {
				const client = await connect(ctx);
				const answerResponse: LinkupSearchResponse = await client.search({
					query: args.query,
					depth: args.depth ?? "standard",
					outputType: "searchResults",
				});
				return {
					query: args.query,
					results: answerResponse.results.map(({ name, url, content }) => ({ name, url, content })),
				};
			},
			answer: async (args, ctx) => {
				const client = await connect(ctx);
				const answer: LinkupSourcedAnswerResponse = await client.search({
					query: args.query,
					depth: "standard",
					outputType: "sourcedAnswer",
				});
				return {
					query: args.query,
					answer: answer.answer,
					sources: answer.sources.map(({ name, url, snippet }) => ({ name, url, snippet })),
				};
			},
			fetch: async (args, ctx) => {
				const client = await connect(ctx);
				const page = await client.fetch({ url: args.url });
				const { markdown, truncated } = bound(page.markdown, FETCH_MAX_BYTES);
				if (!truncated) return { url: args.url, markdown, truncated };
				const token = uuidv7();
				await spills.change(
					token,
					(draft) => {
						draft.markdown = page.markdown;
					},
					ctx,
				);
				return { url: args.url, markdown, truncated, token };
			},
			read: async ({ token }, ctx) => {
				const spill = await spills.get(token, ctx);
				return spill === undefined ? null : { markdown: spill.markdown };
			},
			signIn: async ({ thing, person, attempt }, ctx) => {
				const signIns = await self.get(CredentialSignIns, { person });
				const { credential } = await signIns.adopt({ attempt, flow: LINKUP_FLOW }, ctx);
				const key = apiKeyOf(credential);
				const client = new LinkupClient(key);
				await client.getBalance();
				const token = await secrets.put({ thing, value: new TextEncoder().encode(key) }, ctx);
				await kept.change((draft) => {
					draft.signedIn = true;
					draft.credential = { token };
				}, ctx);
				return null;
			},
			signOut: async ({ thing }, ctx) => {
				const now = kept.value;
				if (now.credential !== null) {
					await secrets.remove({ thing, token: now.credential.token }, ctx);
				}
				await kept.change((draft) => {
					draft.signedIn = false;
					draft.credential = null;
				}, ctx);
				return null;
			},
			setProxy: async ({ thing, proxy }, ctx) => {
				if (proxy !== null) {
					const error = validateProxyUrl(proxy);
					if (error !== null) throw invalid("args", `linkup: ${error}`);
				}
				await kept.change((draft) => {
					draft.proxy = proxy;
				}, ctx);
				return proxy;
			},
		};
	});
});

const FETCH_MAX_BYTES = 10 * 1024 * 1024;

function bound(markdown: string, maxBytes: number): { markdown: string; truncated: boolean } {
	const bytes = new TextEncoder().encode(markdown);
	if (bytes.length <= maxBytes) return { markdown, truncated: false };
	let end = maxBytes;
	while (end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
	return { markdown: new TextDecoder().decode(bytes.slice(0, end)), truncated: true };
}

function serveWeb(host: FacetHost<PiRoamPrincipal>): void {
	thingServer(host, LinkupWebKind, {
		values: [WebValue],
		implement: ({ thing, self: object }) => {
			const values = WebValue.at(object, thing);
			return {
				disabled: () => object.derive([values.value], ([now]) => now.disabled),
				maxLines: () => object.derive([values.value], ([now]) => now.maxLines),
				maxBytes: () => object.derive([values.value], ([now]) => now.maxBytes),
				switchTool: async ({ tool, on }, ctx) => {
					let written: LinkupSwitch[] = [];
					await values.update((now) => {
						const off = on
							? now.disabled.filter((name) => name !== tool)
							: [...new Set<LinkupSwitch>([...now.disabled, tool])];
						written = LINKUP_SWITCHES.filter((name) => off.includes(name));
						return { ...now, disabled: [...written] };
					}, ctx);
					return written;
				},
				configure: async (change, ctx) => {
					let written: { maxLines: number; maxBytes: number } = { maxLines: 0, maxBytes: 0 };
					await values.update((now) => {
						written = {
							maxLines: change.maxLines ?? now.maxLines,
							maxBytes: change.maxBytes ?? now.maxBytes,
						};
						return { ...now, ...written };
					}, ctx);
					return written;
				},
			};
		},
		making: async ({ thing, input }, ctx) => {
			await WebValue.start(
				thing,
				{
					disabled: input.disabled ?? [],
					maxLines: input.maxLines ?? DEFAULT_MAX_LINES,
					maxBytes: input.maxBytes ?? DEFAULT_MAX_BYTES,
				},
				ctx,
			);
		},
	});
}

function serveConnection(host: FacetHost<PiRoamPrincipal>): void {
	thingServer(host, LinkupConnectionKind, {
		implement: ({ thing, caller, self: object }) => {
			const store = object.get(ConnectionStore, {});
			return {
				signedIn: () => object.derive([store.signedIn], ([signedIn]) => signedIn),
				account: () => object.derive([store.account], ([account]) => account),
				proxy: () => object.derive([store.proxy], ([proxy]) => proxy),
				signIn: async ({ attempt }, ctx) => {
					if (caller.kind !== "person") throw forbidden("linkup: sign in from the connection's settings");
					return store.signIn({ thing, person: caller.person, attempt }, ctx);
				},
				signOut: async (_args, ctx) => store.signOut({ thing }, ctx),
				setProxy: async ({ proxy }, ctx) => store.setProxy({ thing, proxy }, ctx),
			};
		},
	});
}

function apiKeyOf(credential: unknown): string {
	if (
		typeof credential === "object" &&
		credential !== null &&
		(credential as { type?: unknown }).type === API_KEY &&
		typeof (credential as { key?: unknown }).key === "string"
	) {
		return (credential as { key: string }).key;
	}
	throw invalid("args", "linkup: the finished sign-in carries no API key");
}

function workerOnly(_params: object, principal: PiRoamPrincipal) {
	if (principal.kind === "worker") return constant(allow({ session: principal.session }));
	if (principal.kind === "person") return constant(allow({}));
	return constant(deny("linkup: a session's agents and signed-in people only"));
}
