export function validateProxyUrl(value: string): string | null {
  if (value.trim() === "") return null;
  const url = parseUrl(value);
  if (
    url !== null &&
    ["http:", "https:"].includes(url.protocol) &&
    !url.username &&
    !url.password &&
    !value.includes("?") &&
    !value.includes("#")
  )
    return null;
  return "Use an absolute HTTP(S) API base URL without credentials, query, or fragment; leave empty for direct Linkup access.";
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}
