export interface FieldScenario {
	id: string;
	badge: string;
	title: string;
	equipment: string;
	hinglishPrompt: string;
	caption?: string;
	syntheticFaultSVG?: string;
}

export const FIELD_SCENARIOS: FieldScenario[] = [
	{
		id: 'abb-e04',
		badge: 'SOLAR // ABB PVS-100',
		title: 'E04 DC Bus Overvoltage Fault',
		equipment: 'INV-BLR-04',
		hinglishPrompt: 'ABB PVS-100 inverter mein E04 fault aa raha hai, kya karoon?'
	},
	{
		id: 'sap-wo',
		badge: 'SAP PM // READ-BACK GATE',
		title: 'Raise High-Priority SAP Work Order',
		equipment: 'INV-BLR-04',
		hinglishPrompt: 'INV-BLR-04 ke liye SAP mein high priority work order create karo'
	},
	{
		id: 'sap-reserve',
		badge: 'SAP MM + TALLY // SPARES',
		title: 'Check & Reserve SKU-IGBT-402',
		equipment: 'PLANT-PUNE-02',
		hinglishPrompt: 'Pune store mein IGBT spare SKU-IGBT-402 check karke 1 unit reserve karo'
	},
	{
		id: 'snap-e06',
		badge: 'VISION // SNAP & ASK',
		title: 'Red LED 3x Blink Overtemp Photo',
		equipment: 'INV-BLR-04',
		hinglishPrompt: 'Photo dekho — inverter pe red LED 3 baar blink kar rahi hai aur fan slow hai',
		caption: 'ABB PVS-100 red LED blinking 3 times E06 IGBT heatsink overtemperature fan slow'
	},
	{
		id: 'siemens-3wl',
		badge: 'SWITCHGEAR // SIEMENS 3WL',
		title: 'ACB Racking Interlock & ETU76B',
		equipment: 'ACB-PUNE-02',
		hinglishPrompt: 'Siemens 3WL breaker ACB-PUNE-02 rack out karne se pehle safety SOP aur ETU76B trip check batao'
	},
	{
		id: 'flywheel-note',
		badge: 'FLYWHEEL // KNOWLEDGE CAPTURE',
		title: 'Capture Bagasse Dust Workaround',
		equipment: 'ABB PVS-100-TL',
		hinglishPrompt: 'Note save fix: Bay 3 inverter E06 trip sugarcane bagasse dust clogging fan filter, compressed air clean kiya aur RPM verified'
	}
];
