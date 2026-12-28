import { Button } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	ErrorLine,
	InputRow,
	RowHeading,
	RowList,
	RowNote,
	type ThingSettingsProps,
	thingPage,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { SignInForm } from "@earendil-works/pi-roam/v1/web/auth";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { SessionParts, toolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { useState } from "react";
import { LINKUP_CARDS } from "./cards.tsx";
import { PaneEntry } from "./pane.tsx";
import {
	API_KEY,
	LINKUP_FLOW,
	LINKUP_SWITCHES,
	LinkupConnectionKind,
	LinkupWebToolsKind,
	messages,
} from "./contract.ts";
import { LinkupIcon } from "./icon.tsx";

export const CONNECTION_READ = ["signedIn", "account", "proxy"] as const;

export default defineFacet((_host, self) => {
	switchesPage(self, LinkupWebToolsKind, {
		title: messages.message("kindTitle"),
		icon: LinkupIcon,
		note: messages.message("toolsNote"),
		hiddenLine: messages.message("toolsHidden"),
		switches: LINKUP_SWITCHES,
		labels: {
			search: { label: messages.message("toolSearch") },
			answer: { label: messages.message("toolAnswer") },
			fetch: { label: messages.message("toolFetch") },
		},
	});
	thingPage(self, LinkupConnectionKind, {
		title: messages.message("connectionTitle"),
		icon: LinkupIcon,
		views: [],
		configuration: true,
		settings: { component: ConnectionSettings, read: CONNECTION_READ },
	});
	for (const { tool, card } of LINKUP_CARDS) toolCard(self, tool, card);
	self.contribute(SessionParts, [PaneEntry]);
	self.contribute(Translations, messages.translations);
});

function ConnectionSettings({
	held,
	readOnly,
}: ThingSettingsProps<typeof LinkupConnectionKind, typeof CONNECTION_READ>) {
	const { t } = useMessages(messages);
	const action = useAction(held);
	const manage = readOnly || action.pending ? undefined : held.can.manage;
	const [proxy, setProxy] = useState("");

	return (
		<div aria-busy={action.pending}>
			<RowHeading>{t("account")}</RowHeading>
			{manage === undefined ? (
				<RowList>
					<RowNote>{held.data.signedIn ? t("signedIn") : t("signedOut")}</RowNote>
				</RowList>
			) : held.data.signedIn ? (
				<RowList>
					<RowNote>{t("signedIn")}</RowNote>
					<Button
						disabled={action.pending}
						hierarchy="tertiary"
						onClick={() => void action.run((ctx) => manage.signOut({}, ctx))}
					>
						{t("signOut")}
					</Button>
				</RowList>
			) : (
				<SignInForm
					flow={LINKUP_FLOW}
					label={t("signIn")}
					methods={[API_KEY]}
					name={t("connectionTitle")}
					onDone={(attempt) => void action.run((ctx) => manage.signIn({ attempt }, ctx))}
					press="row"
				/>
			)}
			<ErrorLine text={action.error} />

			<RowHeading>{t("proxy")}</RowHeading>
			<RowList>
				<InputRow
					label={t("proxyUrl")}
					onChange={setProxy}
					placeholder="https://linkup-proxy.example.com"
					value={proxy === "" ? (held.data.proxy ?? "") : proxy}
				/>
				<RowNote>{t("proxyHint")}</RowNote>
				{manage !== undefined && (
					<Button
						disabled={action.pending}
						hierarchy="tertiary"
						onClick={() =>
							void action
								.run((ctx) => manage.setProxy({ proxy: proxy === "" ? null : proxy }, ctx))
								.then((done) => {
									if (done.kind === "done") setProxy("");
								})
						}
					>
						{t("saveProxy")}
					</Button>
				)}
			</RowList>
		</div>
	);
}
