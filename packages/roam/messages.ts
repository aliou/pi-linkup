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
		cardSearchedTimes: (count: number, place: "first" | "later") =>
			`${place === "first" ? "Searched" : "searched"} the web ${count === 1 ? "once" : `${count} times`}`,
		cardAnsweredTimes: (count: number, place: "first" | "later") =>
			`${place === "first" ? "Answered" : "answered"} ${count === 1 ? "once" : `${count} times`} with sources`,
		cardReadTimes: (count: number, place: "first" | "later") =>
			`${place === "first" ? "Read" : "read"} ${count === 1 ? "one page" : `${count} pages`}`,
		cardTruncated: "The page is longer than the tool answers with; the full content is in the tool's output.",
		paneTitle: "Linkup page",
		paneOpen: "Open full page",
		paneEmpty: "Open a fetched page to read it whole.",
		paneLoading: "Reading the page…",
		paneGone:
			"The page's full content is gone (the Pi restarted since it was fetched). The card still shows what the tool answered.",
		notConfigured:
			"Linkup is not configured: sign in with an API key or set a proxy in the Linkup connection settings.",
		connectionTitle: "Linkup connection",
		account: "Account",
		signIn: "Sign in with an API key",
		signInApiKey: "API key",
		apiKeyPrompt: "Linkup API key",
		signedIn: "Signed in to Linkup.",
		signedOut: "Not signed in. The tools work only through a proxy until you sign in.",
		signOut: "Sign out",
		proxy: "Proxy",
		proxyUrl: "Proxy URL",
		proxyHint: "A proxy signs the requests itself: no key is sent anywhere. Leave empty to use the API key.",
		saveProxy: "Save proxy",
		tickConnectionRead: "See the Linkup connection",
		tickConnectionUse: "Let agents use the Linkup connection",
		tickConnectionManage: "Manage the Linkup connection",
	},
});
