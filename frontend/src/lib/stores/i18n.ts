export type LanguageCode = 'en' | 'hinglish' | 'hi' | 'ta';

export interface LanguageOption {
	id: LanguageCode;
	label: string;
	shortLabel: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
	{ id: 'hinglish', label: 'Hinglish', shortLabel: 'Hinglish' },
	{ id: 'hi', label: 'हिन्दी (Hindi)', shortLabel: 'हिन्दी' },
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
		...EN_STRINGS,
		askPlaceholder: 'Ask in Hinglish or fault code...'
	},
	hi: {
		hello: 'नमस्ते',
		idlePrompt: 'मैं आपकी क्या मदद कर सकता हूँ?',
		listeningPrompt: 'मैं सुन रहा हूँ...',
		thinkingPrompt: 'मैनुअल जाँच रहा हूँ...',
		respondingPrompt: 'यह जानकारी मिली है',
		interruptedPrompt: 'जी बोलिए, मैं सुन रहा हूँ',
		scenarios: 'परिदृश्य',
		fieldTab: 'फील्ड',
		opsTab: 'ऑप्स',
		offlineCache: 'ऑफ़लाइन कैश सक्रिय',
		askPlaceholder: 'हिन्दी में पूछें या फॉल्ट कोड लिखें...',
		promptsBtn: 'प्रॉम्प्ट',
		cameraTitle: 'उपकरण दिखाएं',
		cameraSubtitle: 'फ़ोटो लें या बात करते हुए लाइव वीडियो दिखाएं',
		cameraNotePlaceholder: 'वैकल्पिक नोट (जैसे फॉल्ट कोड)...',
		uploadBtn: 'अपलोड',
		takePhotoBtn: 'फ़ोटो लें',
		liveVideoBtn: 'लाइव वीडियो',
		opsTitle: 'प्लांट ऑपरेशंस',
		opsSubtitle: 'पुणे सोलर एवं सबस्टेशन क्लस्टर',
		syncData: 'डेटा सिंक करें',
		activeTechs: 'सक्रिय तकनीशियन',
		medianReply: 'औसत जवाब',
		peakLabel: 'अधिकतम',
		awaitingFirstTurn: 'जुड़ा हुआ · पहले प्रश्न की प्रतीक्षा',
		noActiveSessions: 'कोई सक्रिय फील्ड सत्र नहीं',
		medianRepair: 'औसत मरम्मत समय',
		baselineRepair: 'क्रामिक से पहले 46 मिनट',
		verifiedErp: 'सत्यापित ERP कार्य',
		readBackConfirmed: 'वॉइस रीड-बैक द्वारा पुष्ट',
		knowledgeReviews: 'ज्ञान समीक्षा',
		pendingLabel: 'लंबित',
		awaitingSignOffDesc: 'मंज़ूरी के लिए प्रतीक्षित फील्ड नोट्स',
		tabSapSnow: 'SAP और ServiceNow',
		tabManuals: 'मैनुअल और SOP',
		liveFieldUnits: 'लाइव फील्ड इकाइयाँ',
		onlineLabel: 'ऑनलाइन',
		replyLabel: 'जवाब',
		readyLabel: 'तैयार',
		floorNoiseLabel: 'फ़्लोर शोर',
		awaitingSignOffBadge: 'पुष्टि लंबित',
		noActionsYet: 'अभी तक कोई ERP कार्य दर्ज नहीं हुआ है।',
		confirmedLabel: 'पुष्ट',
		cancelledLabel: 'रद्द',
		sapWoCreated: 'SAP वर्क ऑर्डर बनाया गया',
		sapPartReserved: 'SAP स्पेयर पार्ट आरक्षित',
		snowIncidentUpdated: 'ServiceNow टिकट अपडेट',
		flywheelTitle: 'ज्ञान फ़्लाईव्हील समीक्षा',
		allCapturesReviewed: 'सभी फील्ड नोट्स की समीक्षा हो चुकी है।',
		publishedLabel: 'प्रकाशित',
		dismissedLabel: 'अस्वीकृत',
		needsReviewLabel: 'समीक्षा आवश्यक',
		symptomLabel: 'लक्षण:',
		rootCauseLabel: 'मूल कारण:',
		resolutionStepsLabel: 'समाधान के चरण',
		approvePublishBtn: 'स्वीकृत कर प्रकाशित करें',
		dismissBtn: 'खारिज करें'
	},
	ta: {
		hello: 'வணக்கம்',
		idlePrompt: 'நான் எப்படி உதவலாம்?',
		listeningPrompt: 'கேட்டுக்கொண்டிருக்கிறேன்...',
		thinkingPrompt: 'கையேடுகளைச் சரிபார்க்கிறேன்...',
		respondingPrompt: 'கண்டறிந்த விவரம் இதோ',
		interruptedPrompt: 'சொல்லுங்கள், கேட்கிறேன்',
		scenarios: 'காட்சிகள்',
		fieldTab: 'களம்',
		opsTab: 'இயக்கம்',
		offlineCache: 'ஆஃப்லைன் கேச் செயலில்',
		askPlaceholder: 'தமிழில் கேளுங்கள் அல்லது பழுது குறியீடு...',
		promptsBtn: 'மாதிரிகள்',
		cameraTitle: 'கருவியைக் காட்டுங்கள்',
		cameraSubtitle: 'புகைப்படம் எடுக்கவும் அல்லது நேரலை வீடியோ பகிரவும்',
		cameraNotePlaceholder: 'விருப்பக் குறிப்பு (எ.கா. பழுது குறியீடு)...',
		uploadBtn: 'பதிவேற்று',
		takePhotoBtn: 'புகைப்படம்',
		liveVideoBtn: 'நேரலை வீடியோ',
		opsTitle: 'ஆலை செயல்பாடுகள்',
		opsSubtitle: 'புனே சூரிய மற்றும் துணைமின் நிலையம்',
		syncData: 'ஒத்திசைக்கவும்',
		activeTechs: 'செயலில் உள்ள தொழில்நுட்பர்கள்',
		medianReply: 'சராசரி பதில்',
		peakLabel: 'உச்சம்',
		awaitingFirstTurn: 'இணைக்கப்பட்டது · முதல் கேள்விக்காக',
		noActiveSessions: 'செயலில் அமர்வுகள் இல்லை',
		medianRepair: 'சராசரி பழுது நேரம்',
		baselineRepair: 'கிராமிக் முன் 46 நிமிடம்',
		verifiedErp: 'சரிபார்க்கப்பட்ட ERP செயல்கள்',
		readBackConfirmed: 'குரல் மூலம் உறுதிசெய்யப்பட்டது',
		knowledgeReviews: 'அறிவு மதிப்பாய்வு',
		pendingLabel: 'நிலுவையில்',
		awaitingSignOffDesc: 'ஒப்புதலுக்காகக் காத்திருக்கும் பதிவுகள்',
		tabSapSnow: 'SAP & ServiceNow',
		tabManuals: 'கையேடுகள் & SOP',
		liveFieldUnits: 'நேரலை கள அலகுகள்',
		onlineLabel: 'இணைப்பில்',
		replyLabel: 'பதில்',
		readyLabel: 'தயார்',
		floorNoiseLabel: 'தள இரைச்சல்',
		awaitingSignOffBadge: 'ஒப்புதல் நிலுவை',
		noActionsYet: 'இதுவரை ERP செயல்கள் பதிவாகவில்லை.',
		confirmedLabel: 'உறுதி',
		cancelledLabel: 'ரத்து',
		sapWoCreated: 'SAP பணி ஆணை உருவாக்கப்பட்டது',
		sapPartReserved: 'SAP உதிரி பாகம் ஒதுக்கப்பட்டது',
		snowIncidentUpdated: 'ServiceNow டிக்கெட் புதுப்பிக்கப்பட்டது',
		flywheelTitle: 'அறிவு மதிப்பாய்வு',
		allCapturesReviewed: 'அனைத்து பதிவுகளும் மதிப்பாய்வு செய்யப்பட்டன.',
		publishedLabel: 'வெளியிடப்பட்டது',
		dismissedLabel: 'நிராகரிக்கப்பட்டது',
		needsReviewLabel: 'மதிப்பாய்வு தேவை',
		symptomLabel: 'அறிகுறி:',
		rootCauseLabel: 'மூல காரணம்:',
		resolutionStepsLabel: 'தீர்வு படிகள்',
		approvePublishBtn: 'ஒப்புதல் & வெளியிடு',
		dismissBtn: 'நிராகரி'
	}
};

export function getUIStrings(lang: LanguageCode): UIStrings {
	return DICT[lang] ?? DICT.hinglish;
}
