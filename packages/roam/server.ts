import {
	allow,
	constant,
	defineFacet,
	deny,
	forbidden,
	type Ctx,
	type FacetHost,
	invalid,
	bool,
	method,
	nul,
	obj,
	type PiRoamPrincipal,
	type SingletonHandle,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { CredentialFlows, CredentialSignIns } from "@earendil-works/pi-roam/v1/server/auth";
import { OneThing, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import type { LinkupSearchResponse, LinkupSourcedAnswerResponse } from "./dist/core.js";
import { LinkupClient, validateProxyUrl } from "./dist/core.js";
import { API_KEY, linkupFlow } from "./connection.ts";
import { LINKUP_FLOW, LINKUP_SWITCHES, LinkupConnectionKind, LinkupWebToolsKind } from "./contract.ts";
import { AnswerArgs, AnswerAnswer, FetchArgs, FetchAnswer, Linkup, SearchArgs, SearchAnswer } from "./own.ts";
import { linkupPlugin } from "./plugin.ts";

const NOT_CONFIGURED = "linkup: no connection is configured: sign in with an API key or set a proxy";

export const ConnectionStore = linkupPlugin.local("connection-store", {
	version: 1,
	params: {},
	members: {
		search: method(SearchArgs, SearchAnswer),
		answer: method(AnswerArgs, AnswerAnswer),
		fetch: method(FetchArgs, FetchAnswer),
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

const WebSwitches = linkupPlugin.thingValue(LinkupWebToolsKind, "switches", switchesValue(LINKUP_SWITCHES));

export default defineFacet((host, self) => {
	serveToolSwitches(host, LinkupWebToolsKind, LINKUP_SWITCHES, WebSwitches);
	self.contribute(CredentialFlows, [linkupFlow()]);
	serveConnection(host);
	host.serve(
		Linkup,
		(_params, _principal, _admission, self) => {
			const store = self.get(ConnectionStore, {});
			return {
				search: (args, ctx) => store.search(args, ctx),
				answer: (args, ctx) => store.answer(args, ctx),
				fetch: (args, ctx) => store.fetch(args, ctx),
			};
		},
		{ admit: workerOnly },
	);
	host.serve(ConnectionStore, (_params, self) => {
		const kept = self.document(Kept as never) as SingletonHandle<KeptValue>;
		const secrets = self.get(Secrets, {});

		const connect = async (ctx: Ctx<PiRoamPrincipal>): Promise<LinkupClient> => {
			const now = kept.value;
			if (now.proxy !== null) return new LinkupClient("", now.proxy);
			if (now.credential === null) throw forbidden(NOT_CONFIGURED);
			const value = await secrets.get(
				{
					thing: self.get(OneThing, { kind: LinkupConnectionKind.name }).thing.value,
					token: now.credential.token,
				},
				ctx,
			);
			return new LinkupClient(new TextDecoder().decode(value));
		};
		return {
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
				const { markdown, truncated } = bound(page.markdown);
				return { url: args.url, markdown, truncated };
			},
		};
	});
});

const FETCH_MAX_BYTES = 50 * 1024;

function bound(markdown: string): { markdown: string; truncated: boolean } {
	const bytes = new TextEncoder().encode(markdown);
	if (bytes.length <= FETCH_MAX_BYTES) return { markdown, truncated: false };
	let end = FETCH_MAX_BYTES;
	while (end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
	return { markdown: new TextDecoder().decode(bytes.slice(0, end)), truncated: true };
}

function serveConnection(host: FacetHost<PiRoamPrincipal>): void {
	thingServer(host, LinkupConnectionKind, {
		implement: ({ thing, caller, self: object }) => {
			const kept = object.document(Kept as never) as SingletonHandle<KeptValue>;
			const secrets = object.get(Secrets, {});
			return {
				signedIn: () => object.derive([kept], ([now]) => now.signedIn),
				account: () => object.derive([kept], ([now]) => now.account),
				proxy: () => object.derive([kept], ([now]) => now.proxy),
				signIn: async ({ attempt }, ctx) => {
					if (caller.kind !== "person") throw forbidden("linkup: sign in from the connection's settings");
					const signIns = await object.get(CredentialSignIns, { person: caller.person });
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
				signOut: async (_args, ctx) => {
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
				setProxy: async ({ proxy }, ctx) => {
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
	return constant(
		principal.kind === "worker" ? allow({ session: principal.session }) : deny("linkup: a session's agents only"),
	);
}
