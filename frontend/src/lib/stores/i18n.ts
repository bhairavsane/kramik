export type LanguageCode = 'en' | 'hinglish' | 'hi' | 'ta';

export interface LanguageOption {
	id: LanguageCode;
	label: string;
	shortLabel: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
	{ id: 'hinglish', label: 'Hinglish', shortLabel: 'Hinglish' },
	{ id: 'hi', label: 'हिन्दी (Simple)', shortLabel: 'हिन्दी' },
	{ id: 'en', label: 'English (India)', shortLabel: 'English' },
	{ id: 'ta', label: 'தமிழ் (Tanglish)', shortLabel: 'தமிழ்' }
];

export interface UIStrings {
	hello: string;
	idlePrompt: string;
	listeningPrompt: string;
	thinkingPrompt: string;
	respondingPrompt: string;
	interruptedPrompt: string;
	scenarios: string;
	fieldTab: string;
	opsTab: string;
	offlineCache: string;
	askPlaceholder: string;
	promptsBtn: string;
	cameraTitle: string;
	cameraSubtitle: string;
	cameraNotePlaceholder: string;
	uploadBtn: string;
	takePhotoBtn: string;
	liveVideoBtn: string;
	opsTitle: string;
	opsSubtitle: string;
	syncData: string;
	activeTechs: string;
	medianReply: string;
	peakLabel: string;
	awaitingFirstTurn: string;
	noActiveSessions: string;
	medianRepair: string;
	baselineRepair: string;
	verifiedErp: string;
	readBackConfirmed: string;
	knowledgeReviews: string;
	pendingLabel: string;
	awaitingSignOffDesc: string;
	tabSapSnow: string;
	tabManuals: string;
	liveFieldUnits: string;
	onlineLabel: string;
	replyLabel: string;
	readyLabel: string;
	floorNoiseLabel: string;
	awaitingSignOffBadge: string;
	noActionsYet: string;
	confirmedLabel: string;
	cancelledLabel: string;
	sapWoCreated: string;
	sapPartReserved: string;
	snowIncidentUpdated: string;
	flywheelTitle: string;
	allCapturesReviewed: string;
	publishedLabel: string;
	dismissedLabel: string;
	needsReviewLabel: string;
	symptomLabel: string;
	rootCauseLabel: string;
	resolutionStepsLabel: string;
	approvePublishBtn: string;
	dismissBtn: string;
}

const EN_STRINGS: UIStrings = {
	hello: 'Hello',
	idlePrompt: 'Can I help you?',
	listeningPrompt: 'Listening to you...',
	thinkingPrompt: 'Checking plant manuals...',
	respondingPrompt: 'Here is what I found',
	interruptedPrompt: 'Go ahead, I am listening',
	scenarios: 'Scenarios',
	fieldTab: 'Field',
	opsTab: 'Ops',
	offlineCache: 'Offline cache active',
	askPlaceholder: 'Ask a question or fault code...',
	promptsBtn: 'Prompts',
	cameraTitle: 'Show equipment',
	cameraSubtitle: 'Take a photo or share live video while talking',
	cameraNotePlaceholder: 'Optional note (e.g. fault code or part)...',
	uploadBtn: 'Upload',
	takePhotoBtn: 'Take photo',
	liveVideoBtn: 'Live video',
	opsTitle: 'Plant operations',
	opsSubtitle: 'Pune Solar and Substation Cluster',
	syncData: 'Sync data',
	activeTechs: 'Active technicians',
	medianReply: 'Median reply',
	peakLabel: 'Peak',
	awaitingFirstTurn: 'Connected · awaiting first turn',
	noActiveSessions: 'No active field sessions',
	medianRepair: 'Median repair time',
	baselineRepair: 'Baseline 46 min before Kramik',
	verifiedErp: 'Verified ERP actions',
	readBackConfirmed: 'Read-back voice confirmed',
	knowledgeReviews: 'Knowledge reviews',
	pendingLabel: 'pending',
	awaitingSignOffDesc: 'Field captures awaiting sign-off',
	tabSapSnow: 'SAP & ServiceNow',
	tabManuals: 'Manuals & SOPs',
	liveFieldUnits: 'Live field units',
	onlineLabel: 'online',
	replyLabel: 'Reply',
	readyLabel: 'Ready',
	floorNoiseLabel: 'Floor noise',
	awaitingSignOffBadge: 'Awaiting sign-off',
	noActionsYet: 'No enterprise actions recorded yet.',
	confirmedLabel: 'Confirmed',
	cancelledLabel: 'Cancelled',
	sapWoCreated: 'SAP work order created',
	sapPartReserved: 'SAP spare part reserved',
	snowIncidentUpdated: 'ServiceNow incident updated',
	flywheelTitle: 'Knowledge flywheel review',
	allCapturesReviewed: 'All technician field captures have been reviewed.',
	publishedLabel: 'Published',
	dismissedLabel: 'Dismissed',
	needsReviewLabel: 'Needs review',
	symptomLabel: 'Symptom:',
	rootCauseLabel: 'Root cause:',
	resolutionStepsLabel: 'Resolution steps',
	approvePublishBtn: 'Approve and publish',
	dismissBtn: 'Dismiss'
};

const DICT: Record<LanguageCode, UIStrings> = {
	en: EN_STRINGS,
	hinglish: {
		hello: 'Namaste',
		idlePrompt: 'Bataiye, kya help karoon?',
		listeningPrompt: 'Sun raha hoon...',
		thinkingPrompt: 'Manual check kar raha hoon...',
		respondingPrompt: 'Ye details mili hain',
		interruptedPrompt: 'Haan boliye, sun raha hoon',
		scenarios: 'Scenarios',
		fieldTab: 'Field',
		opsTab: 'Ops',
		offlineCache: 'Offline cache on hai',
		askPlaceholder: 'Hinglish mein poochein ya fault code likhein...',
		promptsBtn: 'Prompts',
		cameraTitle: 'Machine dikhayein',
		cameraSubtitle: 'Photo lein ya baat karte hue live video dikhayein',
		cameraNotePlaceholder: 'Note likhein (jaise fault code ya part)...',
		uploadBtn: 'Upload',
		takePhotoBtn: 'Photo lein',
		liveVideoBtn: 'Live video',
		opsTitle: 'Plant operations',
		opsSubtitle: 'Pune Solar & Substation Cluster',
		syncData: 'Sync karein',
		activeTechs: 'Active technicians',
		medianReply: 'Avg reply',
		peakLabel: 'Max',
		awaitingFirstTurn: 'Connected · pehle sawal ka wait',
		noActiveSessions: 'Abhi koi active session nahi',
		medianRepair: 'Avg repair time',
		baselineRepair: 'Kramik se pehle 46 min lagte the',
		verifiedErp: 'Confirmed ERP actions',
		readBackConfirmed: 'Voice se confirm kiya gaya',
		knowledgeReviews: 'Field tips review',
		pendingLabel: 'pending',
		awaitingSignOffDesc: 'Approval ke liye pending notes',
		tabSapSnow: 'SAP & ServiceNow',
		tabManuals: 'Manuals & SOPs',
		liveFieldUnits: 'Live field units',
		onlineLabel: 'online',
		replyLabel: 'Reply',
		readyLabel: 'Ready',
		floorNoiseLabel: 'Floor noise',
		awaitingSignOffBadge: 'Confirm pending',
		noActionsYet: 'Abhi koi ERP action record nahi hua.',
		confirmedLabel: 'Confirmed',
		cancelledLabel: 'Cancelled',
		sapWoCreated: 'SAP work order bana',
		sapPartReserved: 'SAP spare part reserve hua',
		snowIncidentUpdated: 'ServiceNow ticket update hua',
		flywheelTitle: 'Field knowledge review',
		allCapturesReviewed: 'Saare field notes review ho chuke hain.',
		publishedLabel: 'Published',
		dismissedLabel: 'Dismissed',
		needsReviewLabel: 'Review baaki',
		symptomLabel: 'Problem:',
		rootCauseLabel: 'Wajah:',
		resolutionStepsLabel: 'Fix karne ke steps',
		approvePublishBtn: 'Approve aur publish',
		dismissBtn: 'Hataein'
	},
	hi: {
		hello: 'नमस्ते',
		idlePrompt: 'बताइए, क्या मदद करूँ?',
		listeningPrompt: 'सुन रहा हूँ...',
		thinkingPrompt: 'मैनुअल चेक कर रहा हूँ...',
		respondingPrompt: 'ये जानकारी मिली है',
		interruptedPrompt: 'हाँ बोलिए, सुन रहा हूँ',
		scenarios: 'सवाल',
		fieldTab: 'फील्ड',
		opsTab: 'ऑप्स',
		offlineCache: 'ऑफ़लाइन कैश चालू है',
		askPlaceholder: 'हिन्दी में पूछें या फॉल्ट कोड लिखें...',
		promptsBtn: 'प्रॉम्प्ट',
		cameraTitle: 'मशीन दिखाएं',
		cameraSubtitle: 'फ़ोटो लें या बात करते हुए लाइव वीडियो दिखाएं',
		cameraNotePlaceholder: 'नोट लिखें (जैसे फॉल्ट कोड)...',
		uploadBtn: 'अपलोड',
		takePhotoBtn: 'फ़ोटो लें',
		liveVideoBtn: 'लाइव वीडियो',
		opsTitle: 'प्लांट ऑपरेशंस',
		opsSubtitle: 'पुणे सोलर और सबस्टेशन क्लस्टर',
		syncData: 'सिंक करें',
		activeTechs: 'एक्टिव टेक्नीशियन',
		medianReply: 'औसत रिप्लाई',
		peakLabel: 'मैक्स',
		awaitingFirstTurn: 'कनेक्टेड · पहले सवाल का इंतज़ार',
		noActiveSessions: 'अभी कोई एक्टिव सेशन नहीं',
		medianRepair: 'औसत रिपेयर टाइम',
		baselineRepair: 'क्रामिक से पहले 46 मिनट लगते थे',
		verifiedErp: 'कन्फर्म ERP एक्शन',
		readBackConfirmed: 'आवाज़ से कन्फर्म किया गया',
		knowledgeReviews: 'फील्ड नोट्स रिव्यू',
		pendingLabel: 'पेंडिंग',
		awaitingSignOffDesc: 'अप्रूवल के लिए पेंडिंग नोट्स',
		tabSapSnow: 'SAP और ServiceNow',
		tabManuals: 'मैनुअल और SOP',
		liveFieldUnits: 'लाइव फील्ड यूनिट्स',
		onlineLabel: 'ऑनलाइन',
		replyLabel: 'रिप्लाई',
		readyLabel: 'रेडी',
		floorNoiseLabel: 'फ़्लोर नॉइज़',
		awaitingSignOffBadge: 'कन्फर्म पेंडिंग',
		noActionsYet: 'अभी तक कोई ERP एक्शन नहीं हुआ है।',
		confirmedLabel: 'कन्फर्म',
		cancelledLabel: 'कैंसिल',
		sapWoCreated: 'SAP वर्क ऑर्डर बना',
		sapPartReserved: 'SAP स्पेयर पार्ट रिज़र्व हुआ',
		snowIncidentUpdated: 'ServiceNow टिकट अपडेट हुआ',
		flywheelTitle: 'फील्ड नॉलेज रिव्यू',
		allCapturesReviewed: 'सभी फील्ड नोट्स रिव्यू हो चुके हैं।',
		publishedLabel: 'पब्लिश्ड',
		dismissedLabel: 'हटाया गया',
		needsReviewLabel: 'रिव्यू बाकी',
		symptomLabel: 'दिक्कत:',
		rootCauseLabel: 'वजह:',
		resolutionStepsLabel: 'ठीक करने के स्टेप्स',
		approvePublishBtn: 'अप्रूव और पब्लिश करें',
		dismissBtn: 'हटाएं'
	},
	ta: {
		hello: 'வணக்கம்',
		idlePrompt: 'என்ன உதவி வேண்டும்?',
		listeningPrompt: 'கேட்டுக்கொண்டிருக்கிறேன்...',
		thinkingPrompt: 'கையேடு பார்க்கிறேன்...',
		respondingPrompt: 'விவரம் இதோ',
		interruptedPrompt: 'சொல்லுங்கள், கேட்கிறேன்',
		scenarios: 'மாதிரி',
		fieldTab: 'களம்',
		opsTab: 'ஆப்ஸ்',
		offlineCache: 'ஆஃப்லைன் கேச் ஆன்',
		askPlaceholder: 'தமிழில் கேளுங்கள் அல்லது பழுது குறியீடு...',
		promptsBtn: 'மாதிரி',
		cameraTitle: 'கருவி காட்டு',
		cameraSubtitle: 'போட்டோ எடுக்கவும் அல்லது லைவ் வீடியோ காட்டவும்',
		cameraNotePlaceholder: 'குறிப்பு (எ.கா. பழுது குறியீடு)...',
		uploadBtn: 'அப்லோடு',
		takePhotoBtn: 'போட்டோ எடு',
		liveVideoBtn: 'லைவ் வீடியோ',
		opsTitle: 'ஆலை செயல்பாடு',
		opsSubtitle: 'புனே சோலார் & சப்ஸ்டேஷன்',
		syncData: 'சிங்க் செய்',
		activeTechs: 'ஆக்டிவ் டெக்னீஷியன்',
		medianReply: 'சராசரி பதில்',
		peakLabel: 'அதிகம்',
		awaitingFirstTurn: 'கனெக்டட் · முதல் கேள்விக்காக',
		noActiveSessions: 'ஆக்டிவ் செஷன் இல்லை',
		medianRepair: 'சராசரி ரிப்பேர் நேரம்',
		baselineRepair: 'கிராமிக் முன் 46 நிமிடம்',
		verifiedErp: 'கன்ஃபார்ம் ERP செயல்',
		readBackConfirmed: 'வாய்ஸ் மூலம் கன்ஃபார்ம் ஆனது',
		knowledgeReviews: 'பீல்ட் நோட்ஸ் ரிவியூ',
		pendingLabel: 'பெண்டிங்',
		awaitingSignOffDesc: 'அப்ரூவல் காத்திருக்கும் நோட்ஸ்',
		tabSapSnow: 'SAP & ServiceNow',
		tabManuals: 'மேனுவல் & SOP',
		liveFieldUnits: 'லைவ் பீல்ட் யூனிட்ஸ்',
		onlineLabel: 'ஆன்லைன்',
		replyLabel: 'பதில்',
		readyLabel: 'ரெடி',
		floorNoiseLabel: 'சத்தம்',
		awaitingSignOffBadge: 'கன்ஃபார்ம் பெண்டிங்',
		noActionsYet: 'இதுவரை ERP செயல் இல்லை.',
		confirmedLabel: 'கன்ஃபார்ம்',
		cancelledLabel: 'கேன்சல்',
		sapWoCreated: 'SAP வொர்க் ஆர்டர் ஆனது',
		sapPartReserved: 'SAP பார்ட் ரிசர்வ் ஆனது',
		snowIncidentUpdated: 'ServiceNow டிக்கெட் அப்டேட்',
		flywheelTitle: 'பீல்ட் நாலெட்ஜ் ரிவியூ',
		allCapturesReviewed: 'எல்லா நோட்ஸும் ரிவியூ ஆனது.',
		publishedLabel: 'பப்ளிஷ்ட்',
		dismissedLabel: 'நீக்கப்பட்டது',
		needsReviewLabel: 'ரிவியூ தேவை',
		symptomLabel: 'பிரச்சனை:',
		rootCauseLabel: 'காரணம்:',
		resolutionStepsLabel: 'சரி செய்யும் படிகள்',
		approvePublishBtn: 'அப்ரூவ் & பப்ளிஷ்',
		dismissBtn: 'நீக்கு'
	}
};

export function getUIStrings(lang: LanguageCode): UIStrings {
	return DICT[lang] ?? DICT.hinglish;
}
