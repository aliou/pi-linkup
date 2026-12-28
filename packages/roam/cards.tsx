import { Button } from "@earendil-works/elanor-react";
import { useMessageText, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ToolCard, useSessionSide } from "@earendil-works/pi-roam/v1/web/transcript";
import { LinkupPane } from "./pane.tsx";
import { messages } from "./messages.ts";

type SearchDetails = {
	readonly query: string;
	readonly results: readonly { readonly name: string; readonly url: string }[];
};

type AnswerDetails = {
	readonly answer: string;
	readonly sources: readonly { readonly name: string; readonly url: string }[];
};

type FetchDetails = { readonly url: string; readonly truncated: boolean; readonly token?: string };

function argsOf(call: { readonly args: { readonly kind: string; readonly value?: unknown } }): Record<string, unknown> {
	return call.args.kind === "object" && typeof call.args.value === "object" && call.args.value !== null
		? (call.args.value as Record<string, unknown>)
		: {};
}

function ResultRows({ rows }: { readonly rows: readonly { readonly name: string; readonly url: string }[] }) {
	return (
		<ul>
			{rows.map((row) => (
				<li key={row.url}>
					<a href={row.url}>{row.name}</a>
				</li>
			))}
		</ul>
	);
}

function OpenPage({ token }: { readonly token: string }) {
	const { t } = useMessages(messages);
	const side = useSessionSide();
	return (
		<Button hierarchy="tertiary" onClick={() => side?.open(LinkupPane, { token })}>
			{t("paneOpen")}
		</Button>
	);
}

function TruncatedNote() {
	const text = useMessageText();
	return <p>{text(messages.message("cardTruncated"))}</p>;
}

export const LINKUP_CARDS: readonly { readonly tool: string; readonly card: ToolCard }[] = [
	{
		tool: "pi__aliou_linkup__web__search",
		card: {
			describe: (call) => {
				const query = argsOf(call).query;
				return {
					kind: "search",
					verb: messages.message("cardSearched"),
					...(typeof query === "string" ? { object: query } : {}),
				};
			},
			summary: (count, place) => ({ message: messages.message("cardSearchedTimes", count, place), count }),
			hasResult: (call) => call.status === "done",
			result: ({ call }) => {
				const details = call.details as SearchDetails | undefined;
				return details === undefined ? null : <ResultRows rows={details.results} />;
			},
		},
	},
	{
		tool: "pi__aliou_linkup__web__answer",
		card: {
			describe: (call) => {
				const query = argsOf(call).query;
				return {
					kind: "tool",
					verb: messages.message("cardAnswered"),
					...(typeof query === "string" ? { object: query } : {}),
				};
			},
			summary: (count, place) => ({ message: messages.message("cardAnsweredTimes", count, place), count }),
			hasResult: (call) => call.status === "done",
			result: ({ call }) => {
				const details = call.details as AnswerDetails | undefined;
				return details === undefined ? null : <ResultRows rows={details.sources} />;
			},
		},
	},
	{
		tool: "pi__aliou_linkup__web__fetch",
		card: {
			describe: (call) => {
				const url = argsOf(call).url;
				return {
					kind: "read",
					verb: messages.message("cardRead"),
					...(typeof url === "string" ? { object: url } : {}),
				};
			},
			summary: (count, place) => ({ message: messages.message("cardReadTimes", count, place), count }),
			hasResult: (call) => call.status === "done",
			result: ({ call }) => {
				const details = call.details as FetchDetails | undefined;
				if (details === undefined) return null;
				return details.token === undefined ? <TruncatedNote /> : <OpenPage token={details.token} />;
			},
		},
	},
];
