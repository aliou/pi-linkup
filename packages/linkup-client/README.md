# @aliou/linkup-client

HTTP client for the [Linkup API](https://linkup.so): search, sourced answers, structured search, page fetch, and balance. Validates responses, supports a proxy base URL (API keys are never forwarded to a proxy), and rejects proxy URLs with credentials, query, or fragment.

```ts
import { LinkupClient } from "@aliou/linkup-client";

const client = new LinkupClient(process.env.LINKUP_API_KEY);
const { results } = await client.search({
  query: "TypeScript release notes",
  outputType: "searchResults",
});
```
