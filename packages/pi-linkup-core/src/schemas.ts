import { SearchDepth, searchFilters } from "@aliou/linkup-client";
import { type Static, Type } from "typebox";

export const webSearchInputSchema = Type.Object({
  query: Type.String({
    description: "The search query. Be specific and detailed for best results.",
  }),
  depth: Type.Optional(SearchDepth),
  ...searchFilters.properties,
  includeImages: Type.Optional(
    Type.Boolean({
      description: "Include relevant image results. Default: false.",
    }),
  ),
  schema: Type.Optional(
    Type.Record(Type.String(), Type.Any(), {
      description:
        "Optional JSON Schema with root type object. Return typed data with sources instead of snippets alone. Adds the structured-search composition premium.",
    }),
  ),
  limit: Type.Optional(
    Type.Integer({
      minimum: 1,
      description:
        "Maximum number of results to return. Defaults to 10. Use fewer (3-5) for focused lookups, more (10-15) for broad research.",
    }),
  ),
});

export type WebSearchParams = Static<typeof webSearchInputSchema>;

export const webAnswerInputSchema = Type.Object({
  query: Type.String({
    description:
      "The question to answer. Be specific and detailed for best results.",
  }),
  depth: Type.Optional(SearchDepth),
  ...searchFilters.properties,
  includeInlineCitations: Type.Optional(
    Type.Boolean({
      description: "Include inline citations in the answer. Default: false.",
    }),
  ),
});

export type WebAnswerParams = Static<typeof webAnswerInputSchema>;

export const webFetchInputSchema = Type.Object({
  url: Type.String({
    description:
      "The URL to fetch. Must point to an HTML page or PDF (PDFs up to 100 MB).",
  }),
  renderJs: Type.Optional(
    Type.Boolean({
      description:
        "Whether to render JavaScript on the page. Default: true (recommended unless the site is known to render server-side). Set to false for faster, cheaper fetching of static pages.",
    }),
  ),
  mode: Type.Optional(
    Type.Union([Type.Literal("standard"), Type.Literal("pro")], {
      description:
        "Retrieval mode. standard (default) for regular pages; pro delivers significantly higher success rates on hard-to-retrieve pages at higher cost (~5-10x).",
    }),
  ),
  includeRawContent: Type.Optional(
    Type.Boolean({
      description:
        "Include raw page content and its contentType. Default: false.",
    }),
  ),
  extractImages: Type.Optional(
    Type.Boolean({
      description: "Include extracted image URLs and alt text. Default: false.",
    }),
  ),
  schema: Type.Optional(
    Type.Record(Type.String(), Type.Any(), {
      description:
        "Optional JSON Schema of type object describing typed data to extract from this page. When set, the result includes a data object alongside the markdown. Keep it shallow; field descriptions tell the model what to look for. Fields with no grounded value are omitted. Adds a flat $0.001 per call.",
    }),
  ),
  instructions: Type.Optional(
    Type.String({
      maxLength: 4000,
      description:
        "Optional extraction rules the schema cannot express (e.g. currency, which prices to keep, how to split rows). Requires schema. Maximum 4000 characters.",
    }),
  ),
});

export type WebFetchParams = Static<typeof webFetchInputSchema>;
