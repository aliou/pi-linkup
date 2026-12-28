import { arr, bool, method, nul, obj, oneOf, opt, Server, SessionId, str, union } from "@earendil-works/pi-roam/v1";
import { linkupPlugin } from "./plugin.ts";

export const SEARCH_QUERY_MAX = 2000;
export const URL_MAX = 2048;

export const SearchArgs = obj({
	query: str({ min: 1, max: SEARCH_QUERY_MAX }),
	depth: opt(oneOf("standard", "deep", "fast")),
});

export const AnswerArgs = obj({ query: str({ min: 1, max: SEARCH_QUERY_MAX }) });

export const FetchArgs = obj({ url: str({ min: 1, max: URL_MAX }) });

export const SearchResult = obj({ name: str(), url: str(), content: opt(str()) });

export const Source = obj({ name: opt(str()), url: str(), snippet: opt(str()) });

export const SearchAnswer = obj({ query: str(), results: arr(SearchResult) });

export const AnswerAnswer = obj({ query: str(), answer: str(), sources: arr(Source) });

export const FetchAnswer = obj({
	url: str(),
	markdown: str(),
	truncated: bool(),
	token: opt(str()),
});

export const ReadAnswer = union([obj({ markdown: str() }), nul()]);

export const Linkup = linkupPlugin.remote("linkup", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ session: opt(SessionId) }),
	state: {},
	methods: {
		search: method(SearchArgs, SearchAnswer),
		answer: method(AnswerArgs, AnswerAnswer),
		fetch: method(FetchArgs, FetchAnswer),
		read: method(obj({ token: str({ min: 1 }) }), ReadAnswer),
	},
});
