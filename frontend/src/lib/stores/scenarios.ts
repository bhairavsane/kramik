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
		subtitle: 'Inverter E04 fault aa raha hai: retrieve ABB PVS-100 LOTO and IGBT steps.',
		prompt: 'ABB PVS-100 inverter mein E04 fault aa raha hai, kya karoon?',
		action: 'prompt'
	},
	{
		id: 'sap-stock',
		title: 'Check IGBT spare stock',
		subtitle: 'Verify Pune Plant 02 inventory for SKU-IGBT-402 and stage a reservation.',
		prompt: 'Pune store mein IGBT spare SKU-IGBT-402 check karke 1 unit reserve karo',
		action: 'prompt'
	},
	{
		id: 'sap-wo',
		title: 'Create SAP work order',
		subtitle: 'Raise a high-priority order for INV-BLR-04 with voice read-back confirmation.',
		prompt: 'INV-BLR-04 ke liye SAP mein high priority work order create karo',
		action: 'prompt'
	},
	{
		id: 'snap-led',
		title: 'Inspect breaker or LED',
		subtitle: 'Open camera or send a fault photo to identify blink codes and terminal damage.',
		prompt: 'ABB PVS-100 red LED blinking 3 times E06 IGBT overtemperature fan slow',
		action: 'camera'
	}
];

export const EXTRA_DEMO_SCENARIOS: QuickStartCard[] = [
	{
		id: 'siemens-3wl',
		title: 'Check Siemens 3WL SOP',
		subtitle: 'Review spring discharge interlock and ETU76B trip unit steps before racking.',
		prompt: 'Siemens 3WL breaker ACB-PUNE-02 rack out karne se pehle safety SOP aur ETU76B trip check batao',
		action: 'prompt'
	},
	{
		id: 'kirloskar-pump',
		title: 'Check Kirloskar pump alignment',
		subtitle: 'Retrieve shaft runout tolerances and suction strainer cavitation checks.',
		prompt: 'Kirloskar PUMP-CHN-09 mein cavitation aur vibration aa raha hai, alignment tolerance kya hai?',
		action: 'prompt'
	},
	{
		id: 'flywheel-note',
		title: 'Save field workaround',
		subtitle: 'Record a verified bay fix into the supervisor Knowledge Flywheel queue.',
		prompt: 'Note save fix: Bay 3 inverter E06 trip sugarcane bagasse dust clogging fan filter, compressed air clean kiya aur RPM verified',
		action: 'prompt'
	}
];
