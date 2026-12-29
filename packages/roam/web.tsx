import { Button, Collapsible, Stack } from "@earendil-works/elanor-react";
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { MANAGE } from "@earendil-works/pi-roam/v1/harness";
import {
	type MakeProps,
	CheckRow,
	ErrorLine,
	InputRow,
	type OverriddenStart,
	RowHeading,
	RowList,
	RowNote,
	SwitchRow,
	type ThingSettingsProps,
	thingPage,
	useAction,
	useMakeState,
	useMessages,
	useOverriddenStart,
	useWatch,
} from "@earendil-works/pi-roam/v1/web";
import { LimitRow, ManageRow } from "@earendil-works/pi-roam/v1/web/harness";
import { SignInForm } from "@earendil-works/pi-roam/v1/web/auth";
import { SessionParts, toolCard } from "@earendil-works/pi-roam/v1/web/transcript";
import { ExpandLessIcon, ExpandMoreIcon } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import {
	API_KEY,
	LINKUP_FLOW,
	LINKUP_SWITCHES,
	LINKUP_TOOLS,
	LinkupConnectionKind,
	LinkupWebKind,
	type LinkupSwitch,
	type LinkupTool,
	messages,
} from "./contract.ts";
import { LINKUP_CARDS } from "./cards.tsx";
import { LinkupLogo } from "./logo.tsx";
import { PaneEntry } from "./pane.tsx";

const TOOL_LABELS = {
	search: "toolSearch",
	answer: "toolAnswer",
	fetch: "toolFetch",
} as const satisfies Record<LinkupTool, string>;

const LINES = [500, 1_000, 2_000, 5_000, 10_000] as const;

const BYTES = [25 * 1024, 50 * 1024, 100 * 1024, 200 * 1024, 500 * 1024] as const;

const WEB_READ = ["disabled", "maxLines", "maxBytes"] as const;

type Fields = { readonly disabled: readonly LinkupSwitch[]; readonly maxLines: number; readonly maxBytes: number };

const FIRST: Fields = { disabled: [], maxLines: 2_000, maxBytes: 50 * 1024 };

type MakeInput = { readonly disabled: readonly LinkupSwitch[]; readonly maxLines?: number; readonly maxBytes?: number };

export default defineFacet((_host, self) => {
	thingPage(self, LinkupWebKind, {
		title: messages.message("kindTitle"),
		icon: LinkupLogo,
		views: [],
		configuration: true,
		make: { component: WebMake as never },
		settings: { component: WebSettings, read: WEB_READ },
		hiddenLine: messages.message("toolsHidden"),
	});
	thingPage(self, LinkupConnectionKind, {
		title: messages.message("connectionTitle"),
		icon: LinkupLogo,
		views: [],
		configuration: true,
		settings: { component: ConnectionSettings, read: ["signedIn", "account", "proxy"] },
	});
	for (const { tool, card } of LINKUP_CARDS) toolCard(self, tool, card);
	self.contribute(SessionParts, [PaneEntry]);
	self.contribute(Translations, messages.translations);
});

function WebMake(props: MakeProps<MakeInput>) {
	return props.overrides === undefined ? (
		<MakeForm {...props} start={FIRST} />
	) : (
		<FromThing {...props} thing={props.overrides} />
	);
}

function FromThing({
	thing,
	...props
}: MakeProps<MakeInput> & { readonly thing: NonNullable<MakeProps<MakeInput>["overrides"]> }) {
	const { start, source } = useOverriddenStart(
		LinkupWebKind,
		props.workspace,
		thing,
		WEB_READ,
		(data): Fields => ({ disabled: data.disabled, maxLines: data.maxLines, maxBytes: data.maxBytes }),
		FIRST,
	);
	return start === undefined ? null : <MakeForm {...props} source={source} start={start} />;
}

function MakeForm({
	blocked,
	onState,
	prefill,
	start,
	source,
}: MakeProps<MakeInput> & { readonly start: Fields; readonly source?: OverriddenStart<unknown>["source"] }) {
	const { t } = useMessages(messages);
	const [fields, setFields] = useState<Fields>(prefill === undefined ? start : { ...start, ...prefill });
	useMakeState(
		onState,
		() => ({
			kind: "ready",
			input: { disabled: [...fields.disabled], maxLines: fields.maxLines, maxBytes: fields.maxBytes },
		}),
		[fields],
	);
	return (
		<div data-linkup-override-source={source}>
			<RowNote>{t("toolsNote")}</RowNote>
			<ToolSwitches
				off={fields.disabled}
				onSwitch={
					blocked
						? undefined
						: (tool, on) => setFields({ ...fields, disabled: switched(fields.disabled, tool, on) })
				}
				row={CheckRow}
			/>
			<ToolLimits
				lines={{ pending: blocked, onPick: (maxLines) => setFields({ ...fields, maxLines }) }}
				bytes={{ pending: blocked, onPick: (maxBytes) => setFields({ ...fields, maxBytes }) }}
				values={fields}
			/>
		</div>
	);
}

function WebSettings({ held, readOnly }: ThingSettingsProps<typeof LinkupWebKind, typeof WEB_READ>) {
	const off = useWatch(held.can.read?.disabled);
	const maxLines = useWatch(held.can.read?.maxLines);
	const maxBytes = useWatch(held.can.read?.maxBytes);
	const edit = readOnly ? undefined : held.can.edit;
	const action = useAction(held);
	const lines = useAction(held);
	const bytes = useAction(held);
	const { t } = useMessages(messages);
	if (off === undefined || maxLines === undefined || maxBytes === undefined) return null;
	const editing = edit === undefined || action.pending ? undefined : edit;
	return (
		<Stack aria-busy={action.pending || lines.pending || bytes.pending} data-linkup-settings>
			<RowNote>{t("toolsNote")}</RowNote>
			<ToolSwitches
				off={off}
				onSwitch={
					editing === undefined
						? undefined
						: (tool, on) => action.run((ctx) => editing.switchTool({ tool, on }, ctx))
				}
			/>
			<ErrorLine text={action.error} />
			<ToolLimits
				lines={{
					pending: lines.pending,
					error: lines.error,
					onPick:
						edit === undefined ? undefined : (maxLines) => lines.run((ctx) => edit.configure({ maxLines }, ctx)),
				}}
				bytes={{
					pending: bytes.pending,
					error: bytes.error,
					onPick:
						edit === undefined ? undefined : (maxBytes) => bytes.run((ctx) => edit.configure({ maxBytes }, ctx)),
				}}
				values={{ maxLines, maxBytes }}
			/>
		</Stack>
	);
}

function switched(off: readonly LinkupSwitch[], tool: LinkupSwitch, on: boolean): readonly LinkupSwitch[] {
	return on ? off.filter((name) => name !== tool) : [...off, tool];
}

function ToolSwitches({
	off,
	onSwitch,
	row: Row = SwitchRow,
}: {
	readonly off: readonly LinkupSwitch[];
	readonly onSwitch: ((tool: LinkupSwitch, on: boolean) => void) | undefined;
	readonly row?: typeof CheckRow | typeof SwitchRow;
}) {
	const { t } = useMessages(messages);
	return (
		<RowList>
			{LINKUP_TOOLS.map((tool) => (
				<Row
					checked={!off.includes(tool)}
					key={tool}
					label={t(TOOL_LABELS[tool])}
					onChange={onSwitch === undefined ? undefined : (on) => onSwitch(tool, on)}
				/>
			))}
			<ManageRow off={off} onSwitch={onSwitch === undefined ? undefined : (on) => onSwitch(MANAGE, on)} row={Row} />
		</RowList>
	);
}

type LimitEdit = { readonly pending?: boolean; readonly error?: string; readonly onPick?: (value: number) => void };

function ToolLimits({
	values,
	lines,
	bytes,
}: {
	readonly values: { readonly maxLines: number; readonly maxBytes: number };
	readonly lines: LimitEdit;
	readonly bytes: LimitEdit;
}) {
	const { t } = useMessages(messages);
	return (
		<>
			<RowHeading>{t("outputLimits")}</RowHeading>
			<RowList>
				<LimitRow
					label={t("maxLines")}
					onPick={lines.onPick}
					pending={lines.pending}
					presets={LINES}
					format={(lines) => t("lines", lines)}
					value={values.maxLines}
				/>
				{lines.error === undefined ? null : (
					<li>
						<ErrorLine text={lines.error} />
					</li>
				)}
				<LimitRow
					label={t("maxBytes")}
					onPick={bytes.onPick}
					pending={bytes.pending}
					presets={BYTES}
					format={(bytes) => t("kilobytes", bytes / 1024)}
					value={values.maxBytes}
				/>
			</RowList>
			<ErrorLine text={bytes.error} />
			<RowNote>{t("limitsNote")}</RowNote>
		</>
	);
}

function ConnectionSettings({
	held,
	readOnly,
}: ThingSettingsProps<typeof LinkupConnectionKind, ["signedIn", "account", "proxy"]>) {
	const { t } = useMessages(messages);
	const action = useAction(held);
	const manage = readOnly || action.pending ? undefined : held.can.manage;
	const [proxy, setProxy] = useState("");
	const [advanced, setAdvanced] = useState(held.data.proxy !== null);

	return (
		<Stack aria-busy={action.pending}>
			<RowHeading>{t("account")}</RowHeading>
			{manage === undefined || held.data.signedIn ? (
				<RowList>
					<RowNote>{held.data.signedIn ? t("signedIn") : t("signedOut")}</RowNote>
					{manage !== undefined && held.data.signedIn && (
						<Button
							disabled={action.pending}
							hierarchy="tertiary"
							onClick={() => void action.run((ctx) => manage.signOut({}, ctx))}
						>
							{t("signOut")}
						</Button>
					)}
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

			<Collapsible.Root onOpenChange={setAdvanced} open={advanced}>
				<Collapsible.Trigger
					render={<Button hierarchy="tertiary" iconEnd={advanced ? <ExpandLessIcon /> : <ExpandMoreIcon />} />}
				>
					{t("advanced")}
				</Collapsible.Trigger>
				<Collapsible.Panel>
					<RowHeading>{t("proxy")}</RowHeading>
					<RowList>
						<InputRow
							label={t("proxyUrl")}
							onChange={setProxy}
							placeholder="https://ai.example.ts.net/v1/connectors/linkup/v1"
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
				</Collapsible.Panel>
			</Collapsible.Root>
		</Stack>
	);
}
