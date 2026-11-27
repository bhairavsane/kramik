export interface ParsedAgentTurn {
	summary: string;
	steps: string[];
	safetyCallout: string | null;
	followUp: string | null;
}

export function parseAgentResponse(raw: string): ParsedAgentTurn {
	let text = raw.replace(/^\[[^\]]+\]\s*/, '').trim();

	let safetyCallout: string | null = null;
	const safetyMatch = text.match(/Safety:\s*([A-Z0-9_]+)\.?/i);
	if (safetyMatch) {
		const code = safetyMatch[1].toUpperCase();
		if (code.includes('HIGH_VOLTAGE') || code.includes('ARC_FLASH') || code.includes('LOTO')) {
			safetyCallout = 'Safety First: Isolate DC/AC & apply LOTO before opening panel.';
		} else if (code.includes('GLOVES') || code.includes('PPE')) {
			safetyCallout = 'Safety First: Wear insulated PPE gloves and verify zero energy before contact.';
		}
		text = text.replace(safetyMatch[0], '').trim();
	} else if (/LOTO|isolator|capacitor|voltage/i.test(text)) {
		safetyCallout = 'Safety First: Isolate DC/AC & apply LOTO before opening panel.';
	}

	let followUp: string | null = null;
	const followMatch = text.match(/(Kya main [^?]+\?)$/i);
	if (followMatch) {
		followUp = followMatch[1].trim();
		text = text.slice(0, text.length - followMatch[0].length).trim();
	}

	// Extract numbered steps like " 1) ... 2) ..." without splitting "(0)" inside text
	const numbered = text.split(/(?=(?:^|\s)\d+\)\s+)/).map((s) => s.trim()).filter(Boolean);
	const steps: string[] = [];
	const introParts: string[] = [];

	for (const part of numbered) {
		const m = part.match(/^\d+\)\s*(.+)$/);
		if (m) {
			steps.push(m[1].trim());
		} else {
			introParts.push(part);
		}
	}

	const summary = introParts.join(' ').replace(/\s+\./g, '.').trim() || text;
	return { summary, steps, safetyCallout, followUp };
}
