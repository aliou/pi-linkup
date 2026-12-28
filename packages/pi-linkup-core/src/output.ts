import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { JsonValue } from "@earendil-works/pi-ai";
import { type Static, unsafe } from "@earendil-works/pi-schema";

export const STRUCTURED_MAX_BYTES = 1024 * 1024;

export interface TruncateResult {
  content: string;
  truncated: boolean;
  outputLines: number;
  totalLines: number;
  outputBytes: number;
  totalBytes: number;
}

export type TruncateFn = (
  content: string,
  options: { maxLines: number; maxBytes: number },
) => TruncateResult;

async function writePrivateOutput(content: string, filename: string) {
  const directory = await mkdtemp(join(tmpdir(), "pi-linkup-"));
  const path = join(directory, filename);
  await writeFile(path, content, { encoding: "utf8", mode: 0o600, flag: "wx" });
  return path;
}

export async function previewContent(
  content: string,
  options: { maxLines: number; maxBytes: number; truncate: TruncateFn },
) {
  const { maxLines, maxBytes, truncate } = options;
  let result = truncate(content, { maxLines, maxBytes });
  if (!result.truncated) {
    return { ...result, preview: result.content, tempFilePath: undefined };
  }

  const tempFilePath = await writePrivateOutput(content, "output.md");
  const notice = `\n\n[Output truncated. Full content: ${tempFilePath}]`;
  result = truncate(content, {
    maxLines: Math.max(1, maxLines - 3),
    maxBytes: Math.max(1, maxBytes - Buffer.byteLength(notice)),
  });
  return { ...result, preview: result.content + notice, tempFilePath };
}

export type StructuredOutput<T> =
  | (T & { truncated: false })
  | {
      truncated: true;
      fullOutputPath: string;
    };

export function structuredOutputSchema<S extends object>(data: S) {
  return unsafe<StructuredOutput<Static<S>>>({
    description:
      "Complete API data up to 1 MiB, independent of the model-facing preview. Larger results return truncated: true and a private JSON file path instead of inline data.",
    anyOf: [
      {
        allOf: [
          data,
          {
            type: "object",
            properties: { truncated: { const: false } },
            required: ["truncated"],
          },
        ],
      },
      {
        type: "object",
        properties: {
          truncated: { const: true },
          fullOutputPath: {
            type: "string",
            description:
              "Private JSON file containing the complete result when it exceeds 1 MiB. Read this file to recover the result.",
          },
        },
        required: ["truncated", "fullOutputPath"],
      },
    ],
  });
}

export async function structuredContent<T extends Record<string, JsonValue>>(
  data: T,
) {
  const result = { ...data, truncated: false as const };
  const json = JSON.stringify(result);
  if (Buffer.byteLength(json) <= STRUCTURED_MAX_BYTES) return result;
  return {
    truncated: true as const,
    fullOutputPath: await writePrivateOutput(json, "output.json"),
  };
}
