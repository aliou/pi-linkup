import { flowOf } from "@earendil-works/pi-roam/v1/auth";
import type { CredentialFlow } from "@earendil-works/pi-roam/v1/server/auth";
import { nul, obj, str, union, type Static } from "@earendil-works/pi-roam/v1";
import { LinkupClient } from "./dist/core.js";
import { LINKUP_FLOW, messages } from "./contract.ts";

export const API_KEY = "api_key";

export const KeptCredential = union([obj({ token: str() }), nul()]);

export type KeptCredential = Static<typeof KeptCredential>;

export function linkupFlow(): CredentialFlow {
	return {
		flow: LINKUP_FLOW,
		methods: [{ method: API_KEY, label: messages.message("signInApiKey") }],
		failures: "own",
		run: async (interaction) => {
			const key = await interaction.prompt({ type: "secret", message: "Linkup API key" });
			await new LinkupClient(key).getBalance();
			return { type: "api_key", key };
		},
	};
}
