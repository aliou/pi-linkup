import {
  arr,
  map,
  num,
  obj,
  oneOf,
  opt,
  type Static,
  str,
  unsafe,
} from "@earendil-works/pi-schema";

export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json };

export const linkupSearchResultSchema = obj(
  {
    name: str(),
    url: str(),
    content: opt(str()),
    type: opt(oneOf(["text", "image"])),
    favicon: opt(str()),
  },
  { open: true },
);

export const linkupSearchResponseSchema = obj(
  { results: arr(linkupSearchResultSchema) },
  { open: true },
);

export const linkupStructuredSearchResponseSchema = obj(
  {
    data: map(unsafe<Json>()),
    sources: arr(linkupSearchResultSchema),
  },
  { open: true },
);

export const linkupSourceSchema = obj(
  {
    name: str(),
    url: str(),
    snippet: opt(str()),
    favicon: opt(str()),
  },
  { open: true },
);

export const linkupAnswerResponseSchema = obj(
  {
    answer: str(),
    sources: arr(linkupSourceSchema),
  },
  { open: true },
);

export const linkupFetchResponseSchema = obj(
  {
    markdown: str(),
    favicon: opt(str()),
    data: opt(map(unsafe<Json>())),
    rawContent: opt(str()),
    contentType: opt(str()),
    images: opt(arr(obj({ alt: str(), url: str() }, { open: true }))),
  },
  { open: true },
);

export const linkupBalanceResponseSchema = obj(
  { balance: num() },
  { open: true },
);

export const linkupErrorResponseSchema = obj(
  { error: obj({ message: str() }, { open: true }) },
  { open: true },
);

export type LinkupSearchResult = Static<typeof linkupSearchResultSchema>;
export type LinkupSearchResponse = Static<typeof linkupSearchResponseSchema>;
export type LinkupStructuredSearchResponse = Static<
  typeof linkupStructuredSearchResponseSchema
>;
export type LinkupSource = Static<typeof linkupSourceSchema>;
export type LinkupSourcedAnswerResponse = Static<
  typeof linkupAnswerResponseSchema
>;
export type LinkupFetchResponse = Static<typeof linkupFetchResponseSchema>;
export type LinkupBalanceResponse = Static<typeof linkupBalanceResponseSchema>;

export const LINKUP_PRICING = {
  standardSearch: 0.005,
  deepSearch: 0.05,
  standardAnswer: 0.006,
  deepAnswer: 0.055,
  fetchNoJs: 0.001,
  fetchWithJs: 0.005,
  fetchProNoJs: 0.005,
  fetchProWithJs: 0.01,
  fetchStructured: 0.001,
} as const;
