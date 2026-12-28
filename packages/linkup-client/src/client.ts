import {
  arr,
  compile,
  obj,
  oneOf,
  opt,
  type Static,
  str,
} from "@earendil-works/pi-schema";
import packageJson from "../package.json" with { type: "json" };
import { validateProxyUrl } from "./config";

import {
  type LinkupBalanceResponse,
  type LinkupFetchResponse,
  type LinkupSearchResponse,
  type LinkupSourcedAnswerResponse,
  type LinkupStructuredSearchResponse,
  linkupAnswerResponseSchema,
  linkupBalanceResponseSchema,
  linkupErrorResponseSchema,
  linkupFetchResponseSchema,
  linkupSearchResponseSchema,
  linkupStructuredSearchResponseSchema,
} from "./types";

const BASE_URL = "https://api.linkup.so/v1";

const errorResponse = compile(linkupErrorResponseSchema);

export const SearchDepth = oneOf(["flash", "fast", "standard", "deep"], {
  description:
    "Search depth: 'flash' for lowest-latency indexed snippets (alpha), 'fast' for one-shot indexed retrieval, 'standard' (default) for single-pass agentic search, 'deep' for multi-step research. flash and fast do not interpret retrieval instructions.",
});

export type SearchDepthType = Static<typeof SearchDepth>;

export const searchFilterProperties = {
  includeDomains: opt(
    arr(str(), {
      maxItems: 100,
      description: "Restrict search to these domains (up to 100).",
    }),
  ),
  excludeDomains: opt(
    arr(str(), {
      maxItems: 100,
      description: "Exclude these domains from search (up to 100).",
    }),
  ),
  fromDate: opt(
    str({
      format: "date",
      description:
        "Earliest result date, YYYY-MM-DD; after 1970-01-01 and before toDate.",
    }),
  ),
  toDate: opt(
    str({
      format: "date",
      description:
        "Latest result date, YYYY-MM-DD; after fromDate or 1970-01-01.",
    }),
  ),
};

export const searchFilters = obj(searchFilterProperties);

type SearchParams = Static<typeof searchFilters> & {
  query: string;
  depth: SearchDepthType;
  maxResults?: number;
  includeImages?: boolean;
  signal?: AbortSignal;
} & (
    | { outputType: "searchResults" }
    | { outputType: "sourcedAnswer"; includeInlineCitations?: boolean }
    | {
        outputType: "structured";
        structuredOutputSchema: Record<string, unknown>;
      }
  );

export class LinkupClient {
  constructor(
    private apiKey: string,
    private proxyUrl = "",
  ) {
    const error = validateProxyUrl(proxyUrl);
    if (error !== null) throw new Error(error);
    this.proxyUrl = proxyUrl.trim().replace(/\/+$/, "");
  }

  private async request<T>(
    endpoint: string,
    parse: (value: unknown) => T,
    options: RequestInit = {},
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await fetch(`${this.proxyUrl || BASE_URL}${endpoint}`, {
      ...options,
      signal,
      headers: {
        ...(!this.proxyUrl ? { Authorization: `Bearer ${this.apiKey}` } : {}),
        "Content-Type": "application/json",
        "User-Agent": `pi-linkup/${packageJson.version} (+https://github.com/aliou/pi-linkup)`,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error: unknown = await response.json().catch(() => undefined);
      throw new Error(
        errorResponse.check(error)
          ? (error as { error: { message: string } }).error.message
          : `HTTP ${response.status}: ${response.statusText}`,
      );
    }

    const body = await response.json();
    return parse(body);
  }

  async search(
    params: SearchParams & { outputType: "searchResults" },
  ): Promise<LinkupSearchResponse>;
  async search(
    params: SearchParams & { outputType: "sourcedAnswer" },
  ): Promise<LinkupSourcedAnswerResponse>;
  async search(
    params: SearchParams & { outputType: "structured" },
  ): Promise<LinkupStructuredSearchResponse>;
  async search(
    params: SearchParams,
  ): Promise<
    | LinkupSearchResponse
    | LinkupSourcedAnswerResponse
    | LinkupStructuredSearchResponse
  >;
  async search(
    params: SearchParams,
  ): Promise<
    | LinkupSearchResponse
    | LinkupSourcedAnswerResponse
    | LinkupStructuredSearchResponse
  > {
    if (
      (params.fromDate !== undefined && params.fromDate <= "1970-01-01") ||
      (params.toDate !== undefined && params.toDate <= "1970-01-01")
    ) {
      throw new Error("Search dates must be after 1970-01-01.");
    }
    if (
      params.fromDate !== undefined &&
      params.toDate !== undefined &&
      params.fromDate >= params.toDate
    ) {
      throw new Error("fromDate must be before toDate.");
    }
    const { query, signal, ...options } = params;
    if (params.outputType === "structured") {
      if (params.structuredOutputSchema.type !== "object") {
        throw new Error(
          "The structured search schema must have type 'object'.",
        );
      }
      return this.request(
        "/search",
        parseWith(linkupStructuredSearchResponseSchema),
        {
          method: "POST",
          body: JSON.stringify({
            q: query,
            ...options,
            structuredOutputSchema: JSON.stringify(
              params.structuredOutputSchema,
            ),
            includeSources: true,
          }),
        },
        signal,
      );
    }
    const body = { q: query, ...options };
    return this.request(
      "/search",
      parseWith(
        params.outputType === "searchResults"
          ? linkupSearchResponseSchema
          : linkupAnswerResponseSchema,
      ),
      {
        method: "POST",
        body: JSON.stringify(body),
      },
      signal,
    );
  }

  async fetch(params: {
    url: string;
    renderJs?: boolean;
    mode?: "standard" | "pro";
    includeRawContent?: boolean;
    extractImages?: boolean;
    schema?: Record<string, unknown>;
    instructions?: string;
    signal?: AbortSignal;
  }): Promise<LinkupFetchResponse> {
    if (params.instructions !== undefined && params.schema === undefined) {
      throw new Error(
        "The 'instructions' parameter requires 'schema' to be set.",
      );
    }

    if (
      params.instructions !== undefined &&
      params.instructions.length > 4000
    ) {
      throw new Error(
        "The 'instructions' parameter must be at most 4000 characters.",
      );
    }
    if (params.schema !== undefined && params.schema.type !== "object") {
      throw new Error("The 'schema' parameter must have type 'object'.");
    }

    const body: Record<string, unknown> = {
      url: params.url,
      renderJs: params.renderJs ?? true,
    };
    if (params.mode !== undefined) body.mode = params.mode;
    if (params.includeRawContent !== undefined)
      body.includeRawContent = params.includeRawContent;
    if (params.extractImages !== undefined)
      body.extractImages = params.extractImages;
    if (params.schema !== undefined) body.schema = params.schema;
    if (params.instructions !== undefined)
      body.instructions = params.instructions;

    return this.request(
      "/fetch",
      parseWith(linkupFetchResponseSchema),
      {
        method: "POST",
        body: JSON.stringify(body),
      },
      params.signal,
    );
  }

  async getBalance(signal?: AbortSignal): Promise<LinkupBalanceResponse> {
    return this.request(
      "/credits/balance",
      parseWith(linkupBalanceResponseSchema),
      {
        method: "GET",
      },
      signal,
    );
  }
}

function parseWith<T>(schema: object): (value: unknown) => T {
  const check = compile(schema);
  return (value: unknown) => {
    const result = check.validate(value);
    if (!result.ok) {
      throw new Error(
        `Invalid API response: ${result.errors.map((e) => `${e.path}: ${e.message}`).join(", ")}`,
      );
    }
    return result.value as T;
  };
}
