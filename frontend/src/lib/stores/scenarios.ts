export interface QuickStartCard {
	id: string;
	title: string;
	subtitle: string;
	prompt: string;
	action: 'prompt' | 'camera';
}

export const QUICK_START_CARDS: QuickStartCard[] = [
	{
		id: 'abb-e04',
		title: 'Diagnose inverter E04',
		subtitle: 'ABB PVS-100 DC bus overvoltage and LOTO isolation steps',
		prompt: 'ABB PVS-100 inverter mein E04 fault aa raha hai, kya karoon?',
		action: 'prompt'
	},
	{
		id: 'sap-stock',
		title: 'Check IGBT spare stock',
		subtitle: 'Verify Pune Plant 02 inventory for SKU-IGBT-402',
		prompt: 'Pune store mein IGBT spare SKU-IGBT-402 check karke 1 unit reserve karo',
		action: 'prompt'
	},
	{
		id: 'abb-manual',
		title: 'Retrieve ABB maintenance manual',
		subtitle: 'Pull fault codes E01–E12 and thermal fan RPM specs',
		prompt: 'ABB PVS-100 manual mein E06 overtemperature aur fan SKU details dikhao',
		action: 'prompt'
	},
	{
		id: 'sap-wo',
		title: 'Create SAP work order',
		subtitle: 'Raise high-priority order for INV-BLR-04 via voice confirmation',
		prompt: 'INV-BLR-04 ke liye SAP mein high priority work order create karo',
		action: 'prompt'
	},
	{
		id: 'snow-close',
		title: 'Close ServiceNow INC0041902',
		subtitle: 'Resolve live ServiceNow incident via Spoken Read-Back Gate',
		prompt: 'ServiceNow ticket INC0041902 ko RESOLVED mark karo after IGBT replacement and LOTO verification',
		action: 'prompt'
	},
	{
		id: 'kirloskar-tanglish',
		title: 'Tanglish pump cavitation check',
		subtitle: 'Kirloskar KDS pump alignment and seal SOP in Tanglish',
		prompt: 'Kirloskar pump PUMP-CHN-09 cavitation noise varudhu, alignment matrum seal SOP sollunga',
		action: 'prompt'
	}
];

export const EXTRA_DEMO_SCENARIOS: QuickStartCard[] = [
	{
		id: 'snap-led',
		title: 'Inspect breaker or LED photo',
		subtitle: 'Open camera or sample fault snapshot for visual diagnosis',
		prompt: 'ABB PVS-100 red LED blinking 3 times E06 IGBT overtemperature fan slow',
		action: 'camera'
	},
	{
		id: 'siemens-3wl',
		title: 'Siemens 3WL racking SOP',
		subtitle: 'Spring discharge interlock and ETU76B trip unit steps',
		prompt: 'Siemens 3WL breaker ACB-PUNE-02 rack out karne se pehle safety SOP aur ETU76B trip check batao',
		action: 'prompt'
	},
	{
		id: 'flywheel-note',
		title: 'Save field workaround',
		subtitle: 'Log resolved bay insight to supervisor Knowledge Flywheel',
		prompt: 'Note save fix: Bay 3 inverter E06 trip sugarcane bagasse dust clogging fan filter, compressed air clean kiya aur RPM verified',
		action: 'prompt'
	}
];
