import { linkupPlugin } from "./plugin.ts";

export const messages = linkupPlugin.messages({
	en: {
		kindTitle: "Linkup Web",
		toolsNote: "Agents can search the web, answer questions with sources and read pages through Linkup.",
		toolsHidden: "Disabled here: agents here and below get no Linkup tools.",
		toolSearch: "Search the web",
		toolAnswer: "Answer questions with sources",
		toolFetch: "Read a web page",
		cardSearched: "Searched the web",
		cardAnswered: "Answered with sources",
		cardRead: "Read",
		cardSources: "Sources",
		cardResultCount: (count: number) => `${count} result${count === 1 ? "" : "s"}`,
		notConfigured:
			"Linkup is not configured: sign in with an API key or set a proxy in the Linkup connection settings.",
	},
});
