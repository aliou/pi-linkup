# pi-linkup

Pi extensions for Linkup web tools, published as pnpm workspace packages (`packages/pi` is the released extension, `packages/linkup-client` the API client). Preserve released tool names, defaults, and result fields; calls can spend users' API credits.

- Do not make billed API calls in tests or verification without explicit authorization. Use controlled HTTP responses.
- When updating Pi dependencies, check upstream extension contracts and run the real extension-loading tests. Keep host SDK packages in optional peers, with exact development versions. Keep API response schemas open so new upstream fields do not break parsing.
- Keep display previews separate from complete structured results. Spill files must remain private.
- Settings are global; project files must not control exposure or proxy routing. Exposure is read during registration. Never forward LINKUP_API_KEY to a configured proxy.
- Add a Changeset for user-facing changes.
- When tool behavior changes, update `packages/pi/README.md` and `packages/pi/skills/linkup/SKILL.md`. Keep the README focused on onboarding and the skill focused on agent workflows.
