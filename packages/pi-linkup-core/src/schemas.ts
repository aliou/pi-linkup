import { SearchDepth, searchFilterProperties } from "@aliou/linkup-client";
import {
  bool,
  int,
  map,
  obj,
  oneOf,
  opt,
  type Static,
  str,
  unknown,
} from "@earendil-works/pi-schema";

/**
 * Type-level phantom matching TypeBox's TUnsafe, so coding-agent's
 * ToolDefinition infers the parameter type from a pi-schema schema.
 */
export interface ToolSchema<T> {
  readonly "~unsafe": T;
}

const webSearchInputSchemaSchema = obj(
  {
    query: str({
      description:
        "The search query. Be specific and detailed for best results.",
    }),
    depth: opt(SearchDepth),
    ...searchFilterProperties,
    includeImages: opt(
      bool({
        description: "Include relevant image results. Default: false.",
      }),
    ),
    schema: opt(
      map(unknown(), {
        description:
          "Optional JSON Schema with root type object. Return typed data with sources instead of snippets alone. Adds the structured-search composition premium.",
      }),
    ),
    limit: opt(
      int({
        minimum: 1,
        description:
          "Maximum number of results to return. Defaults to 10. Use fewer (3-5) for focused lookups, more (10-15) for broad research.",
      }),
    ),
  },
  { open: true },
);

export const webSearchInputSchema =
  webSearchInputSchemaSchema as unknown as ToolSchema<WebSearchParams>;

export type WebSearchParams = Static<typeof webSearchInputSchemaSchema>;

const webAnswerInputSchemaSchema = obj(
  {
    query: str({
      description:
        "The question to answer. Be specific and detailed for best results.",
    }),
    depth: opt(SearchDepth),
    ...searchFilterProperties,
    includeInlineCitations: opt(
      bool({
        description: "Include inline citations in the answer. Default: false.",
      }),
    ),
  },
  { open: true },
);

export const webAnswerInputSchema =
  webAnswerInputSchemaSchema as unknown as ToolSchema<WebAnswerParams>;

export type WebAnswerParams = Static<typeof webAnswerInputSchemaSchema>;

const webFetchInputSchemaSchema = obj(
  {
    url: str({
      description:
        "The URL to fetch. Must point to an HTML page or PDF (PDFs up to 100 MB).",
    }),
    renderJs: opt(
      bool({
        description:
          "Whether to render JavaScript on the page. Default: true (recommended unless the site is known to render server-side). Set to false for faster, cheaper fetching of static pages.",
      }),
    ),
    mode: opt(
      oneOf(["standard", "pro"], {
        description:
          "Retrieval mode. standard (default) for regular pages; pro delivers significantly higher success rates on hard-to-retrieve pages at higher cost (~5-10x).",
      }),
    ),
    includeRawContent: opt(
      bool({
        description:
          "Include raw page content and its contentType. Default: false.",
      }),
    ),
    extractImages: opt(
      bool({
        description:
          "Include extracted image URLs and alt text. Default: false.",
      }),
    ),
    schema: opt(
      map(unknown(), {
        description:
          "Optional JSON Schema of type object describing typed data to extract from this page. When set, the result includes a data object alongside the markdown. Keep it shallow; field descriptions tell the model what to look for. Fields with no grounded value are omitted. Adds a flat $0.001 per call.",
      }),
    ),
    instructions: opt(
      str({
        maxLength: 4000,
        description:
          "Optional extraction rules the schema cannot express (e.g. currency, which prices to keep, how to split rows). Requires schema. Maximum 4000 characters.",
      }),
    ),
  },
  { open: true },
);

export const webFetchInputSchema =
  webFetchInputSchemaSchema as unknown as ToolSchema<WebFetchParams>;

export type WebFetchParams = Static<typeof webFetchInputSchemaSchema>;
