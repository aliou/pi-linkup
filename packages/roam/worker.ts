import { type Context, defineFacet, forbidden, until, withTicks } from "@earendil-works/pi-roam/v1";
import { againAll, againWhen, type HeldThing, thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { agentTool } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import { defineTool, switchesTools } from "@earendil-works/pi-roam/v1/worker/harness";
import { DEFAULT_MAX_BYTES, DEFAULT_MAX_LINES, LINKUP_SWITCHES, LinkupWebKind, type LinkupSwitch } from "./contract.ts";
import { AnswerArgs, FetchArgs, Linkup, SearchArgs } from "./own.ts";

type Held = HeldThing<typeof LinkupWebKind>;

export default defineFacet((_host, self) => {
	let nearestNow: string | undefined;
	const inEffect = (thing: string) => thing === nearestNow;
	thingHarness(self, LinkupWebKind, (things) => {
		const nearest = things.at(-1);
		nearestNow = nearest?.thing;
		const use = nearest === undefined ? undefined : withTicks(nearest.ref, "use");
		if (nearest === undefined || use === undefined) return {};
		const off = use.disabled.value;
		const maxLines = use.maxLines.value;
		const maxBytes = use.maxBytes.value;
		return {
			tools: [search(maxLines, maxBytes), answer(), fetch(maxBytes)]
				.filter((tool) => !(off as readonly string[]).includes(switchOfName(tool.name)))
				.map((tool) => guarded(tool, nearest, inEffect)),
			again: againAll(
				againWhen([use.disabled], (off) => (off as readonly string[]).map((name) => name).join(",")),
				againWhen([use.maxLines], (lines) => String(lines)),
				againWhen([use.maxBytes], (bytes) => String(bytes)),
			),
		};
	});
	switchesTools(self, LinkupWebKind, {
		description: "Web search, cited answers and page fetch through Linkup.",
		names: LINKUP_SWITCHES,
		seed: "Linkup",
	});
});

function switchOfName(name: string): LinkupSwitch {
	return name.split("__").at(-1) as LinkupSwitch;
}

async function settled(held: Held, context: Context): Promise<void> {
	try {
		await until(held.ref.state, (now) => now.kind !== "loading", context);
	} catch {
		context.abortSignal?.throwIfAborted();
	}
}

function guarded<T extends { readonly name: string; readonly execute: (...args: never[]) => unknown }>(
	tool: T,
	held: Held,
	inEffect: (thing: string) => boolean,
) {
	const name = switchOfName(tool.name);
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

function cut(text: string, maxLines: number, maxBytes: number): { text: string; truncated: boolean } {
	const lines = text.split("\n");
	const byLines = lines.length > maxLines ? lines.slice(0, maxLines).join("\n") : text;
	const bytes = new TextEncoder().encode(byLines);
	if (bytes.length <= maxBytes) {
		return { text: byLines, truncated: lines.length > maxLines };
	}
	let end = maxBytes;
	while (end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
	return { text: new TextDecoder().decode(bytes.slice(0, end)), truncated: true };
}

function search(maxLines: number, maxBytes: number) {
	return defineTool({
		name: agentTool(LinkupWebKind.name, "search"),
		direct: true,
		description:
			"Searches the web and answers with a list of results. " +
			'`depth` is "standard" by default, "deep" for hard questions and "fast" for quick lookups. ' +
			"For a synthesized answer with sources, use linkup_web_answer instead.",
		parameters: SearchArgs,
		replay: "safe",
		execute: async ({ query, depth }, _api, context) => {
			const answer = await chord(async (ctx) => (await ctx.get(Linkup, {})).search({ query, depth }, ctx), context);
			const results = answer.results.map((result) => {
				if (result.content === undefined) return { ...result, truncated: false };
				const content = cut(result.content, maxLines, maxBytes);
				return { ...result, content: content.text, truncated: content.truncated };
			});
			return {
				output: [
					{
						type: "text",
						text: results
							.map((result) => `## ${result.name}\nURL: ${result.url}\n${result.content ?? ""}`)
							.join("\n\n"),
					},
				],
				details: { query, results },
			};
		},
	});
}

function answer() {
	return defineTool({
		name: agentTool(LinkupWebKind.name, "answer"),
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

function fetch(maxBytes: number) {
	return defineTool({
		name: agentTool(LinkupWebKind.name, "fetch"),
		direct: true,
		description: "Fetches a web page and answers with its content as Markdown.",
		parameters: FetchArgs,
		replay: "safe",
		execute: async ({ url }, _api, context) => {
			const page = await chord(async (ctx) => (await ctx.get(Linkup, {})).fetch({ url }, ctx), context);
			const { text, truncated } = cut(page.markdown, DEFAULT_MAX_LINES, maxBytes);
			return {
				output: [{ type: "text", text }],
				details: { ...page, markdown: text, truncated: page.truncated || truncated },
			};
		},
	});
}
