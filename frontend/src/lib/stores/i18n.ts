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
	medianRepair: string;
	verifiedErp: string;
	knowledgeReviews: string;
}

const DICT: Record<LanguageCode, UIStrings> = {
	en: {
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
		medianRepair: 'Median repair time',
		verifiedErp: 'Verified ERP actions',
		knowledgeReviews: 'Knowledge reviews'
	},
	hinglish: {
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
		askPlaceholder: 'Ask in Hinglish or fault code...',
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
		medianRepair: 'Median repair time',
		verifiedErp: 'Verified ERP actions',
		knowledgeReviews: 'Knowledge reviews'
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
		medianRepair: 'औसत मरम्मत समय',
		verifiedErp: 'सत्यापित ERP कार्य',
		knowledgeReviews: 'ज्ञान समीक्षा'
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
		medianRepair: 'சராசரி பழுது நேரம்',
		verifiedErp: 'சரிபார்க்கப்பட்ட ERP செயல்கள்',
		knowledgeReviews: 'அறிவு மதிப்பாய்வு'
	}
};

export function getUIStrings(lang: LanguageCode): UIStrings {
	return DICT[lang] ?? DICT.hinglish;
}
