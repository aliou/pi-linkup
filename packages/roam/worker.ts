import { type Context, defineFacet, forbidden, until, withTicks } from "@earendil-works/pi-roam/v1";
import { againWhen, type HeldThing, thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { switchOf } from "@earendil-works/pi-roam/v1/harness";
import { agentTool } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import { defineTool, switchesTools } from "@earendil-works/pi-roam/v1/worker/harness";
import { LINKUP_SWITCHES, LinkupWebToolsKind } from "./contract.ts";
import { AnswerArgs, FetchArgs, Linkup, SearchArgs, SEARCH_QUERY_MAX, URL_MAX } from "./own.ts";

type Held = HeldThing<typeof LinkupWebToolsKind>;

export default defineFacet((_host, self) => {
	let nearestNow: string | undefined;
	const inEffect = (thing: string) => thing === nearestNow;
	thingHarness(self, LinkupWebToolsKind, (things) => {
		const nearest = things.at(-1);
		nearestNow = nearest?.thing;
		const use = nearest === undefined ? undefined : withTicks(nearest.ref, "use");
		if (nearest === undefined || use === undefined) return {};
		const off = use.disabled.value;
		return {
			tools: [search(), answer(), fetch()]
				.filter((tool) => !(off as readonly string[]).includes(switchOf(tool.name)))
				.map((tool) => guarded(tool, nearest, inEffect)),
			again: againWhen([use.disabled], (now) =>
				[...LINKUP_SWITCHES, "manage"].filter((name) => (now as readonly string[]).includes(name)).join(","),
			),
		};
	});
	switchesTools(self, LinkupWebToolsKind, {
		description: "Web search, cited answers and page fetch through Linkup.",
		names: LINKUP_SWITCHES,
		seed: "Linkup Web",
	});
});

async function settled(held: Held, context: Context): Promise<void> {
	try {
		await until(held.ref.state, (now) => now.kind !== "loading", context);
	} catch {
		context.abortSignal?.throwIfAborted();
	}
}

function guarded(
	tool: ReturnType<typeof search | typeof answer | typeof fetch>,
	held: Held,
	inEffect: (thing: string) => boolean,
) {
	const name = switchOf(tool.name);
	return {
		...tool,
		execute: async (args: unknown, api: unknown, context: Context | undefined) => {
			if (held.ref.state.value.kind === "loading") await settled(held, context as Context);
			if (!inEffect(held.thing)) throw forbidden(`${tool.name} comes from tool switches no longer in effect`);
			const use = held.ref.state.value.kind === "live" ? withTicks(held.ref, "use") : undefined;
			if (use === undefined) throw forbidden(`${tool.name} is no longer given here`);
			if ((use.disabled.value as readonly string[]).includes(name))
				throw forbidden(`${tool.name} is switched off here`);
			return tool.execute(args as never, api as never, context as never);
		},
	};
}

function search() {
	return defineTool({
		name: agentTool(LinkupWebToolsKind.name, "search"),
		direct: true,
		description:
			"Searches the web and answers with a list of results. " +
			'`depth` is "standard" by default, "deep" for hard questions and "fast" for quick lookups. ' +
			"For a synthesized answer with sources, use linkup_web_answer instead.",
		parameters: SearchArgs,
		replay: "safe",
		execute: async ({ query, depth }, _api, context) => {
			const answer = await chord(async (ctx) => (await ctx.get(Linkup, {})).search({ query, depth }, ctx), context);
			return {
				output: [
					{
						type: "text",
						text: answer.results
							.map((result) => `## ${result.name}\nURL: ${result.url}\n${result.content ?? ""}`)
							.join("\n\n"),
					},
				],
				details: answer,
			};
		},
	});
}

function answer() {
	return defineTool({
		name: agentTool(LinkupWebToolsKind.name, "answer"),
		direct: true,
		description:
			"Answers a question from the web with a synthesized answer and its sources. " +
			"Prefer this over linkup_web_search when the person asks a question and wants an answer.",
		parameters: AnswerArgs,
		replay: "safe",
		execute: async ({ query }, _api, context) => {
			const answer = await chord(async (ctx) => (await ctx.get(Linkup, {})).answer({ query }, ctx), context);
			return {
				output: [
					{
						type: "text",
						text: [
							answer.answer,
							...answer.sources.map((source) => `- ${source.name ?? source.url}: ${source.url}`),
						].join("\n\n"),
					},
				],
				details: answer,
			};
		},
	});
}

function fetch() {
	return defineTool({
		name: agentTool(LinkupWebToolsKind.name, "fetch"),
		direct: true,
		description: "Fetches a web page and answers with its content as Markdown.",
		parameters: FetchArgs,
		replay: "safe",
		execute: async ({ url }, _api, context) => {
			const page = await chord(async (ctx) => (await ctx.get(Linkup, {})).fetch({ url }, ctx), context);
			return { output: [{ type: "text", text: page.markdown }], details: page };
		},
	});
}
