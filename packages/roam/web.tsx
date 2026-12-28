import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { LinkupIcon } from "./icon.tsx";
import { LINKUP_SWITCHES, LinkupWebToolsKind, messages } from "./contract.ts";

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
});
