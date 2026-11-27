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
		title: 'Inverter E04 fault aa raha hai',
		subtitle: 'Diagnose ABB PVS-100 DC overvoltage',
		prompt: 'ABB PVS-100 inverter mein E04 fault aa raha hai, kya karoon?',
		action: 'prompt'
	},
	{
		id: 'sap-stock',
		title: 'Check IGBT spare stock',
		subtitle: 'Query SAP Pune Plant inventory',
		prompt: 'Pune store mein IGBT spare SKU-IGBT-402 check karke 1 unit reserve karo',
		action: 'prompt'
	},
	{
		id: 'sap-wo',
		title: 'Create SAP Work Order',
		subtitle: 'Test voice read-back safety confirmation',
		prompt: 'INV-BLR-04 ke liye SAP mein high priority work order create karo',
		action: 'prompt'
	},
	{
		id: 'snap-led',
		title: 'Snap & inspect breaker LED',
		subtitle: 'Open camera or sample fault photo diagnostic',
		prompt: 'ABB PVS-100 red LED blinking 3 times E06 IGBT overtemperature fan slow',
		action: 'camera'
	}
];

export const EXTRA_DEMO_SCENARIOS: QuickStartCard[] = [
	{
		id: 'siemens-3wl',
		title: 'Siemens 3WL racking SOP',
		subtitle: 'Spring discharge & ETU76B trip unit check',
		prompt: 'Siemens 3WL breaker ACB-PUNE-02 rack out karne se pehle safety SOP aur ETU76B trip check batao',
		action: 'prompt'
	},
	{
		id: 'kirloskar-pump',
		title: 'Kirloskar pump cavitation',
		subtitle: 'Shaft alignment tolerance & strainer check',
		prompt: 'Kirloskar PUMP-CHN-09 mein cavitation aur vibration aa raha hai, alignment tolerance kya hai?',
		action: 'prompt'
	},
	{
		id: 'flywheel-note',
		title: 'Save field workaround note',
		subtitle: 'Capture tip to Supervisor Knowledge Flywheel',
		prompt: 'Note save fix: Bay 3 inverter E06 trip sugarcane bagasse dust clogging fan filter, compressed air clean kiya aur RPM verified',
		action: 'prompt'
	}
];
