import {
  previewContent as preview,
  STRUCTURED_MAX_BYTES,
  structuredContent,
  structuredOutputSchema,
} from "@aliou/pi-linkup-core";
import {
  DEFAULT_MAX_BYTES,
  DEFAULT_MAX_LINES,
  truncateHead,
} from "@earendil-works/pi-coding-agent";

export { STRUCTURED_MAX_BYTES, structuredContent, structuredOutputSchema };

export async function previewContent(
  content: string,
  maxLines = DEFAULT_MAX_LINES,
  maxBytes = DEFAULT_MAX_BYTES,
) {
  return preview(content, { maxLines, maxBytes, truncate: truncateHead });
}
