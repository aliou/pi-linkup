import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, isChordError, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { agentTool } from "@earendil-works/pi-roam/v1";
import {
	builtInPlugin,
	ids,
	type KindServer,
	kindServer,
	pluginFacet,
	toolNames,
} from "@earendil-works/pi-roam/v1/testing";
import { LinkupWebKind } from "../contract.ts";
import { Linkup } from "../own.ts";
import server from "../server.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SESSION_ID = ids.session("s-test");

let t: KindServer<typeof LinkupWebKind>;

/** The session's worker: the only principal the Linkup calls admit. */
const worker = (): PiRoamPrincipal => ({ kind: "worker", session: SESSION_ID });

before(async () => {
	t = await kindServer(
		{ name: "aliou.linkup", root: ROOT, server },
		LinkupWebKind,
		context,
		await Promise.all([
			pluginFacet(builtInPlugin("secrets"), "server", context),
			pluginFacet(builtInPlugin("auth"), "server", context),
		]),
	);
});

after(() => t.close());

describe("the linkup web tools kind", () => {
	it("gives the three switched tools, one per switch", async () => {
		const workspace = await t.workspace(SESSION_ID);
		const thing = await t.thingIn(workspace, "Linkup", { disabled: [], maxLines: 2000, maxBytes: 51200 });
		await t.giving({ session: SESSION_ID, workspace }, [thing], async (part) => {
			assert.deepEqual(toolNames(part), [
				agentTool(LinkupWebKind.name, "answer"),
				agentTool(LinkupWebKind.name, "fetch"),
				agentTool(LinkupWebKind.name, "search"),
			]);
		});
	});

	it("leaves a switched-off tool out", async () => {
		const workspace = await t.workspace(SESSION_ID);
		const thing = await t.thingIn(workspace, "Linkup", {
			disabled: ["search", "manage"],
			maxLines: 2000,
			maxBytes: 51200,
		});
		await t.giving({ session: SESSION_ID, workspace }, [thing], async (part) => {
			assert.deepEqual(toolNames(part), [
				agentTool(LinkupWebKind.name, "answer"),
				agentTool(LinkupWebKind.name, "fetch"),
			]);
		});
	});

	it("refuses the Linkup calls while no connection is configured", async () => {
		const workspace = await t.workspace(SESSION_ID);
		const thing = await t.thingIn(workspace, "Linkup", { disabled: [], maxLines: 2000, maxBytes: 51200 });
		await t.holding(worker(), workspace, thing, async (ref, ctx) => {
			const held = await ctx.get(Linkup, {});
			await assert.rejects(
				held.search({ query: "test" }, ctx),
				(error: unknown) => isChordError(error) && error.code === "forbidden",
			);
		});
	});
});
