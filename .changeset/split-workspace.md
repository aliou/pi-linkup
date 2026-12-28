---
"@aliou/pi-linkup": minor
"@aliou/linkup-client": minor
---

Split the repo into a pnpm workspace: the Linkup API client is now published as `@aliou/linkup-client`, shared tool schemas and output helpers live in a private `@aliou/pi-linkup-core`, and the extension package `@aliou/pi-linkup` is unchanged in behavior. All schemas are now authored with `@earendil-works/pi-schema` instead of `typebox`; tool parameter validation is unchanged and `depth` values are declared as an enum.
