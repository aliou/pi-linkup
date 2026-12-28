import { useEffect, useState } from "react";
import {
	type Action,
	ErrorLine,
	type PlainAccess,
	useAction,
	useHeld,
	useMessages,
	type RouteShape,
	type ViewRoute,
} from "@earendil-works/pi-roam/v1/web";
import { sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { LinkupIcon } from "./icon.tsx";
import { messages } from "./messages.ts";
import { plugin } from "@earendil-works/pi-roam/v1/web";
import type { Context } from "@earendil-works/pi-roam/v1";
import { Linkup } from "./own.ts";

export type PaneSpot = { readonly token: string } | undefined;

const linkupWeb = plugin("aliou.linkup");

export const LinkupPane = linkupWeb.sidePart<PaneSpot>("page");

export const paneRoute: RouteShape<PaneSpot> = {
	parse: (segments) => {
		const [token] = segments;
		if (token === undefined) return { value: undefined, inner: [] };
		if (segments.length > 1 || token === "") return undefined;
		return { value: { token }, inner: [] };
	},
	format: (spot) => (spot === undefined ? [] : [spot.token]),
};

export const PaneEntry = sidePart({
	token: LinkupPane,
	title: messages.message("paneTitle"),
	icon: LinkupIcon,
	component: PaneView,
	route: paneRoute,
	opens: "open",
	tabs: "each",
});

function PaneView({ route }: { readonly route: ViewRoute<PaneSpot> }) {
	const { t } = useMessages(messages);
	const hold = useHeld(Linkup, {}, NOTHING);
	const action = useAction(hold.kind === "ready" ? hold.held : undefined);
	const piece = route.value;
	if (piece === undefined) return <p>{t("paneEmpty")}</p>;
	if (hold.kind === "loading") return <p>{t("paneLoading")}</p>;
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	if (hold.kind === "unavailable") return <p>{t("paneGone")}</p>;
	return <PaneContent action={action} plain={hold.held.plain} token={piece.token} />;
}

const NOTHING = [] as const;

function PaneContent({
	action,
	plain,
	token,
}: {
	readonly action: Action;
	readonly plain: PlainAccess<typeof Linkup>;
	readonly token: string;
}) {
	const { t } = useMessages(messages);
	const [page, setPage] = useState<{ readonly markdown: string } | null | undefined>(undefined);
	useEffect(() => {
		let live = true;
		action
			.run((ctx) => plain.read({ token }, ctx))
			.then(
				(answer) => {
					if (live)
						setPage(answer.kind === "done" ? (answer.value as { readonly markdown: string } | null) : null);
				},
				() => {
					if (live) setPage(null);
				},
			);
		return () => {
			live = false;
		};
	}, [action, plain, token]);
	if (page === undefined) return <p>{t("paneLoading")}</p>;
	if (page === null) return <p>{t("paneGone")}</p>;
	return <pre>{page.markdown}</pre>;
}
