---
"@aliou/pi-linkup": minor
"@aliou/linkup-client": minor
---

Split the repo into a pnpm workspace: the Linkup API client is now published as `@aliou/linkup-client`, shared tool schemas and output helpers live in a private `@aliou/pi-linkup-core`, and the extension package `@aliou/pi-linkup` is unchanged in behavior.
