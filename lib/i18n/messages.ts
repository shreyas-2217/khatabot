import type { Language } from "@/lib/db/types";

export interface Messages {
  privateOnly: string;
  startFirst: string;
  mediaOnly: string;
  comingSoon: string;
  languagePrompt: string;
  namePrompt: string;
  nameTooLong: string;
  welcome: string;
  welcomeBack: string;
  help: string;
  unknownCommand: string;
  languageUpdated: string;
  examples: string;
  confirmQuestion: string;
  save: string;
  edit: string;
  cancel: string;
  saved: string;
  cancelled: string;
  alreadySaved: string;
  expired: string;
  resend: string;
  undoQuestion: string;
  undo: string;
  keep: string;
  undone: string;
  undoExpired: string;
  kept: string;
  nothingToUndo: string;
  noDraft: string;
  limitReached: string;
  rateLimited: string;
  parseFailed: string;
  emptyParse: string;
  discardedDraft: string;
  clarifyGiveUp: string;
  pleaseWait: string;
  reading: string;
  transcriptLabel: string;
  totalLabel: string;
  sale: string;
  expense: string;
  creditGiven: string;
  creditReceived: string;
  entries: string;
  voiceTooLarge: string;
  voiceFailed: string;
  voiceHint: string;
  todayTitle: string;
  summaryTitle: string;
  sales: string;
  expenses: string;
  profit: string;
  entriesLabel: string;
  topItems: string;
  creditGivenToday: string;
  outstandingCredit: string;
  noEntriesToday: string;
  shopFallback: string;
  dashboardLink: string;
  dashboardButton: string;
  linkExpiredTitle: string;
  linkExpiredBody: string;
  dashboardEmpty: string;
  outstanding: string;
  credit: string;
  recentEntries: string;
  downloadCsv: string;
  lastWeekTitle: string;
  thisMonthTitle: string;
  partyStatement: string;
  partyNotFound: string;
  noTransactions: string;
  weeklyTitle: string;
  weeklyNoData: string;
  weeklyDeltaUp: string;
  weeklyDeltaDown: string;
  weeklyDeltaFlat: string;
  weeklyTopItemChanged: string;
  weeklyCreditAging: string;
  weeklyPriceChanges: string;
  weeklyUnusualDay: string;
}

const en: Messages = {
  privateOnly: "I work only in private chats. Open me directly in Telegram.",
  startFirst: "Send /start first so I can set up your shop.",
  mediaOnly: "Send a text message or a voice note about a sale, expense, or credit.",
  comingSoon: "Text and voice entry is coming next. For now, try /help.",
  languagePrompt: "Choose the language you want to use.",
  namePrompt: "What is your shop name? Send it as a text message.",
  nameTooLong: "Please keep the shop name under 80 characters.",
  welcome:
    "Welcome, {name}! Send a sale, expense, or credit in English, Hindi, or Kannada — by text or voice.",
  welcomeBack: "Welcome back! Send a sale, expense, or credit whenever you're ready.",
  help:
    "Here is what I can do:\n• Send a sale, expense, or credit in text or voice\n• /today — today's totals\n• /summary — this evening's summary\n• /weekly — last week's insight\n• /dashboard — open your dashboard\n• /undo — remove the last saved batch\n• /cancel — discard a pending entry\n• /language — change language\n\nEvery entry is shown to you before it is saved.",
  unknownCommand: "I don't know that command. Send /help to see what I can do.",
  languageUpdated: "Language updated.",
  examples: 'Try: "5 biscuit packets sold 50 rupees" or "bought rice 2000".',
  confirmQuestion: "Save this entry?",
  save: "Save",
  edit: "Edit",
  cancel: "Cancel",
  saved: "✅ Saved.",
  cancelled: "Cancelled.",
  alreadySaved: "Already saved.",
  expired: "This draft expired. Please send it again.",
  resend: "Send the entry again with the correction.",
  undoQuestion: "Undo these {count} entries?",
  undo: "Undo",
  keep: "Keep",
  undone: "Undone.",
  undoExpired: "That batch is older than 24 hours, so it can't be undone.",
  kept: "Kept.",
  nothingToUndo: "Nothing to undo in the last 24 hours.",
  noDraft: "There is no pending entry.",
  limitReached: "You've reached today's limit of {limit} entries. Please try again tomorrow.",
  rateLimited: "The parser is busy right now. Please try again in a minute.",
  parseFailed: "I couldn't read that. Please try again with a shorter sentence.",
  emptyParse: 'I couldn\'t find a sale, expense, or credit in that. Try: "sold 2 tea for 20 rupees".',
  discardedDraft: "I discarded the previous unfinished entry.",
  clarifyGiveUp:
    "I still need more detail, so I've cancelled this entry. Please send it in one sentence with the amount and item.",
  pleaseWait: "Please wait a moment and try again.",
  reading: "Reading your message…",
  transcriptLabel: 'Heard: "{text}"',
  totalLabel: "Total",
  sale: "Sale",
  expense: "Expense",
  creditGiven: "Credit given",
  creditReceived: "Credit received",
  entries: "entries",
  voiceTooLarge: "That voice note is too large. Please send one under 5 MB.",
  voiceFailed: "I couldn't hear that voice note. Please resend it or type the entry.",
  voiceHint: "You can also send a voice note.",
  todayTitle: "Today",
  summaryTitle: "Today's summary",
  sales: "Sales",
  expenses: "Expenses",
  profit: "Profit",
  entriesLabel: "Entries",
  topItems: "Top items",
  creditGivenToday: "Credit given today",
  outstandingCredit: "Outstanding credit",
  noEntriesToday: "No entries today. Send a sale or expense anytime.",
  shopFallback: "Your shop",
  dashboardLink: "Your dashboard link is valid for 7 days.",
  dashboardButton: "Open dashboard",
  linkExpiredTitle: "This link has expired",
  linkExpiredBody: "Send /dashboard in Telegram to get a new link.",
  dashboardEmpty: "No entries yet. Send a sale in Telegram.",
  outstanding: "Outstanding",
  credit: "Credit",
  recentEntries: "Recent entries",
  downloadCsv: "Download CSV",
  lastWeekTitle: "Last 7 days",
  thisMonthTitle: "This month",
  partyStatement: "Statement for {party}",
  partyNotFound: "No transactions found for \"{party}\". Check the name and try again.",
  noTransactions: "No transactions in this period.",
  weeklyTitle: "Weekly insight",
  weeklyNoData: "No entries last week.",
  weeklyDeltaUp: "up {pct}% vs last week",
  weeklyDeltaDown: "down {pct}% vs last week",
  weeklyDeltaFlat: "flat vs last week",
  weeklyTopItemChanged: "Top item changed from {prev} to {current}",
  weeklyCreditAging: "Udhaar over 7 days",
  weeklyPriceChanges: "Price changes",
  weeklyUnusualDay: "Most unusual day: {date} — {amount} sales vs {average} average",
};

const hi: Messages = {
  privateOnly: "मैं सिर्फ़ निजी चैट में काम करता हूँ। मुझे सीधे Telegram में खोलें।",
  startFirst: "पहले /start भेजें ताकि मैं आपकी दुकान सेट कर सकूँ।",
  mediaOnly: "बिक्री, खर्च या उधार के बारे में टेक्स्ट या वॉइस भेजें।",
  comingSoon: "टेक्स्ट और वॉइस एंट्री जल्द आ रही है। अभी /help आज़माएँ।",
  languagePrompt: "अपनी भाषा चुनें।",
  namePrompt: "आपकी दुकान का नाम क्या है? टेक्स्ट में भेजें।",
  nameTooLong: "दुकान का नाम 80 अक्षरों से कम रखें।",
  welcome:
    "स्वागत है, {name}! बिक्री, खर्च या उधार अंग्रेज़ी, हिंदी या कन्नड़ में टेक्स्ट या वॉइस से भेजें।",
  welcomeBack: "वापस स्वागत है! जब चाहें बिक्री, खर्च या उधार भेजें।",
  help:
    "मैं यह कर सकता हूँ:\n• बिक्री, खर्च या उधार टेक्स्ट/वॉइस में\n• /today — आज का हिसाब\n• /summary — आज का सारांश\n• /weekly — पिछले हफ्ते का विश्लेषण\n• /dashboard — डैशबोर्ड\n• /undo — पिछला बैच हटाएँ\n• /cancel — मौजूदा एंट्री रद्द करें\n• /language — भाषा बदलें\n\nहर एंट्री सेव होने से पहले आपको दिखाई जाएगी।",
  unknownCommand: "यह कमांड मुझे नहीं पता। /help भेजें।",
  languageUpdated: "भाषा बदल गई।",
  examples: 'जैसे: "5 बिस्किट पैकेट 50 रुपये में बेचे" या "2000 का चावल खरीदा"।',
  confirmQuestion: "यह एंट्री सेव करें?",
  save: "सेव करें",
  edit: "बदलें",
  cancel: "रद्द करें",
  saved: "✅ सेव हो गया।",
  cancelled: "रद्द कर दिया।",
  alreadySaved: "पहले ही सेव हो चुका है।",
  expired: "यह ड्राफ़्ट खत्म हो गया। कृपया फिर भेजें।",
  resend: "सुधार के साथ एंट्री फिर भेजें।",
  undoQuestion: "क्या ये {count} एंट्री हटाएँ?",
  undo: "हटाएँ",
  keep: "रहने दें",
  undone: "हटा दिया।",
  undoExpired: "यह बैच 24 घंटे से पुराना है, इसे हटाया नहीं जा सकता।",
  kept: "रहने दिया।",
  nothingToUndo: "पिछले 24 घंटे में हटाने के लिए कुछ नहीं है।",
  noDraft: "कोई पेंडिंग एंट्री नहीं है।",
  limitReached: "आज की सीमा {limit} एंट्री पूरी हो गई। कल फिर कोशिश करें।",
  rateLimited: "पार्सर अभी व्यस्त है। एक मिनट बाद कोशिश करें।",
  parseFailed: "मैं इसे पढ़ नहीं पाया। छोटे वाक्य में फिर भेजें।",
  emptyParse: 'इसमें कोई बिक्री, खर्च या उधार नहीं मिला। जैसे: "2 चाय 20 रुपये में बेची"।',
  discardedDraft: "पिछली अधूरी एंट्री रद्द कर दी।",
  clarifyGiveUp:
    "और जानकारी चाहिए, इसलिए यह एंट्री रद्द कर दी। कृपया रकम और सामान एक वाक्य में भेजें।",
  pleaseWait: "एक पल रुककर फिर कोशिश करें।",
  reading: "आपका संदेश पढ़ रहा हूँ…",
  transcriptLabel: 'सुना: "{text}"',
  totalLabel: "कुल",
  sale: "बिक्री",
  expense: "खर्च",
  creditGiven: "उधार दिया",
  creditReceived: "उधार वापस",
  entries: "एंट्री",
  voiceTooLarge: "वॉइस नोट बहुत बड़ा है। 5 MB से छोटा भेजें।",
  voiceFailed: "वॉइस नोट नहीं सुन पाया। फिर भेजें या टेक्स्ट लिखें।",
  voiceHint: "आप वॉइस नोट भी भेज सकते हैं।",
  todayTitle: "आज",
  summaryTitle: "आज का सारांश",
  sales: "बिक्री",
  expenses: "खर्च",
  profit: "मुनाफ़ा",
  entriesLabel: "एंट्री",
  topItems: "टॉप आइटम",
  creditGivenToday: "आज दिया उधार",
  outstandingCredit: "कुल बाकी उधार",
  noEntriesToday: "आज कोई एंट्री नहीं। जब चाहें बिक्री या खर्च भेजें।",
  shopFallback: "आपकी दुकान",
  dashboardLink: "आपका डैशबोर्ड लिंक 7 दिनों तक चलेगा।",
  dashboardButton: "डैशबोर्ड खोलें",
  linkExpiredTitle: "लिंक खत्म हो गया",
  linkExpiredBody: "Telegram में /dashboard भेजकर नया लिंक पाएँ।",
  dashboardEmpty: "अभी कोई एंट्री नहीं। Telegram में बिक्री भेजें।",
  outstanding: "बाकी",
  credit: "उधार",
  recentEntries: "हाल की एंट्री",
  downloadCsv: "CSV डाउनलोड करें",
  lastWeekTitle: "पिछले 7 दिन",
  thisMonthTitle: "इस महीने",
  partyStatement: "{party} का हिसाब",
  partyNotFound: "\"{party}\" के लिए कोई लेनदेन नहीं मिला। नाम जाँचें और फिर कोशिश करें।",
  noTransactions: "इस अवधि में कोई लेनदेन नहीं।",
  weeklyTitle: "साप्ताहिक विश्लेषण",
  weeklyNoData: "पिछले हफ्ते कोई एंट्री नहीं।",
  weeklyDeltaUp: "पिछले हफ्ते से {pct}% ज़्यादा",
  weeklyDeltaDown: "पिछले हफ्ते से {pct}% कम",
  weeklyDeltaFlat: "पिछले हफ्ते जितना ही",
  weeklyTopItemChanged: "टॉप आइटम {prev} से {current} हो गया",
  weeklyCreditAging: "7 दिन से पुराना उधार",
  weeklyPriceChanges: "कीमत बदलाव",
  weeklyUnusualDay: "सबसे असामान्य दिन: {date} — {amount} बिक्री, औसत {average}",
};

const kn: Messages = {
  privateOnly: "ನಾನು ಖಾಸಗಿ ಚಾಟ್‌ನಲ್ಲಿ ಮಾತ್ರ ಕೆಲಸ ಮಾಡುತ್ತೇನೆ. Telegram ನಲ್ಲಿ ನೇರವಾಗಿ ತೆರೆಯಿರಿ.",
  startFirst: "ಮೊದಲು /start ಕಳುಹಿಸಿ, ನಿಮ್ಮ ಅಂಗಡಿ ಸಿದ್ಧಪಡಿಸುತ್ತೇನೆ.",
  mediaOnly: "ಮಾರಾಟ, ಖರ್ಚು ಅಥವಾ ಉಧಾರದ ಬಗ್ಗೆ ಟೆಕ್ಸ್ಟ್ ಅಥವಾ ಧ್ವನಿ ಸಂದೇಶ ಕಳುಹಿಸಿ.",
  comingSoon: "ಟೆಕ್ಸ್ಟ್ ಮತ್ತು ಧ್ವನಿ ನಮೂದು ಶೀಘ್ರದಲ್ಲೇ ಬರುತ್ತದೆ. ಈಗ /help ಪ್ರಯತ್ನಿಸಿ.",
  languagePrompt: "ನಿಮ್ಮ ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ.",
  namePrompt: "ನಿಮ್ಮ ಅಂಗಡಿಯ ಹೆಸರು ಏನು? ಟೆಕ್ಸ್ಟ್ ಆಗಿ ಕಳುಹಿಸಿ.",
  nameTooLong: "ಅಂಗಡಿಯ ಹೆಸರು 80 ಅಕ್ಷರಗಳಿಗಿಂತ ಕಡಿಮೆ ಇರಲಿ.",
  welcome:
    "ಸ್ವಾಗತ, {name}! ಮಾರಾಟ, ಖರ್ಚು ಅಥವಾ ಉಧಾರವನ್ನು ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಟೆಕ್ಸ್ಟ್/ಧ್ವನಿಯಲ್ಲಿ ಕಳುಹಿಸಿ.",
  welcomeBack: "ಮತ್ತೆ ಸ್ವಾಗತ! ಯಾವಾಗ ಬೇಕಾದರೂ ಮಾರಾಟ, ಖರ್ಚು ಅಥವಾ ಉಧಾರ ಕಳುಹಿಸಿ.",
  help:
    "ನಾನು ಇದನ್ನು ಮಾಡಬಲ್ಲೆ:\n• ಮಾರಾಟ, ಖರ್ಚು, ಉಧಾರ — ಟೆಕ್ಸ್ಟ್/ಧ್ವನಿ\n• /today — ಇಂದಿನ ಲೆಕ್ಕ\n• /summary — ಇಂದಿನ ಸಾರಾಂಶ\n• /weekly — ಕಳೆದ ವಾರದ ವಿಶ್ಲೇಷಣೆ\n• /dashboard — ಡ್ಯಾಶ್‌ಬೋರ್ಡ್\n• /undo — ಕೊನೆಯ ಬ್ಯಾಚ್ ತೆಗೆದುಹಾಕಿ\n• /cancel — ಬಾಕಿ ನಮೂದು ರದ್ದುಮಾಡಿ\n• /language — ಭಾಷೆ ಬದಲಿಸಿ\n\nಪ್ರತಿ ನಮೂದು ಉಳಿಸುವ ಮೊದಲು ನಿಮಗೆ ತೋರಿಸಲಾಗುತ್ತದೆ.",
  unknownCommand: "ಈ ಆಜ್ಞೆ ನನಗೆ ಗೊತ್ತಿಲ್ಲ. /help ಕಳುಹಿಸಿ.",
  languageUpdated: "ಭಾಷೆ ಬದಲಾಗಿದೆ.",
  examples: 'ಉದಾ: "5 ಬಿಸ್ಕೆಟ್ ಪ್ಯಾಕೆಟ್ 50 ರೂಪಾಯಿಗೆ ಮಾರಿದೆ" ಅಥವಾ "2000 ರೂಪಾಯಿ ಅಕ್ಕಿ ಖರೀದಿಸಿದೆ".',
  confirmQuestion: "ಈ ನಮೂದನ್ನು ಉಳಿಸುವುದೇ?",
  save: "ಉಳಿಸಿ",
  edit: "ಬದಲಿಸಿ",
  cancel: "ರದ್ದುಮಾಡಿ",
  saved: "✅ ಉಳಿಸಲಾಗಿದೆ.",
  cancelled: "ರದ್ದುಮಾಡಲಾಗಿದೆ.",
  alreadySaved: "ಈಗಾಗಲೇ ಉಳಿಸಲಾಗಿದೆ.",
  expired: "ಈ ಡ್ರಾಫ್ಟ್ ಅವಧಿ ಮುಗಿದಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಕಳುಹಿಸಿ.",
  resend: "ಸರಿಪಡಿಸಿ ನಮೂದನ್ನು ಮತ್ತೆ ಕಳುಹಿಸಿ.",
  undoQuestion: "ಈ {count} ನಮೂದುಗಳನ್ನು ತೆಗೆದುಹಾಕುವುದೇ?",
  undo: "ತೆಗೆದುಹಾಕಿ",
  keep: "ಹಾಗೆಯೇ ಇರಲಿ",
  undone: "ತೆಗೆದುಹಾಕಲಾಗಿದೆ.",
  undoExpired: "ಈ ಬ್ಯಾಚ್ 24 ಗಂಟೆಗಳಿಗಿಂತ ಹಳೆಯದು, ತೆಗೆದುಹಾಕಲು ಸಾಧ್ಯವಿಲ್ಲ.",
  kept: "ಹಾಗೆಯೇ ಇರಲಿ.",
  nothingToUndo: "ಕಳೆದ 24 ಗಂಟೆಗಳಲ್ಲಿ ತೆಗೆದುಹಾಕಲು ಏನೂ ಇಲ್ಲ.",
  noDraft: "ಬಾಕಿ ನಮೂದು ಏನೂ ಇಲ್ಲ.",
  limitReached: "ಇಂದಿನ {limit} ನಮೂದುಗಳ ಮಿತಿ ಮುಗಿದಿದೆ. ನಾಳೆ ಪ್ರಯತ್ನಿಸಿ.",
  rateLimited: "ಪಾರ್ಸರ್ ಈಗ ಬ್ಯುಸಿಯಾಗಿದೆ. ಒಂದು ನಿಮಿಷದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
  parseFailed: "ಅದನ್ನು ಓದಲಾಗಲಿಲ್ಲ. ಚಿಕ್ಕ ವಾಕ್ಯದಲ್ಲಿ ಮತ್ತೆ ಕಳುಹಿಸಿ.",
  emptyParse: 'ಅದರಲ್ಲಿ ಮಾರಾಟ, ಖರ್ಚು ಅಥವಾ ಉಧಾರ ಕಂಡುಬಂದಿಲ್ಲ. ಉದಾ: "2 ಚಹಾ 20 ರೂಪಾಯಿಗೆ ಮಾರಿದೆ".',
  discardedDraft: "ಹಿಂದಿನ ಅಪೂರ್ಣ ನಮೂದನ್ನು ರದ್ದುಮಾಡಿದೆ.",
  clarifyGiveUp:
    "ಇನ್ನಷ್ಟು ಮಾಹಿತಿ ಬೇಕು, ಹಾಗಾಗಿ ಈ ನಮೂದನ್ನು ರದ್ದುಮಾಡಿದೆ. ಮೊತ್ತ ಮತ್ತು ವಸ್ತುವನ್ನು ಒಂದೇ ವಾಕ್ಯದಲ್ಲಿ ಕಳುಹಿಸಿ.",
  pleaseWait: "ಸ್ವಲ್ಪ ಕಾಯಿರಿ, ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
  reading: "ನಿಮ್ಮ ಸಂದೇಶ ಓದುತ್ತಿದ್ದೇನೆ…",
  transcriptLabel: 'ಕೇಳಿದ್ದು: "{text}"',
  totalLabel: "ಒಟ್ಟು",
  sale: "ಮಾರಾಟ",
  expense: "ಖರ್ಚು",
  creditGiven: "ಉಧಾರ ನೀಡಿದೆ",
  creditReceived: "ಉಧಾರ ಪಡೆದೆ",
  entries: "ನಮೂದುಗಳು",
  voiceTooLarge: "ಧ್ವನಿ ಸಂದೇಶ ತುಂಬಾ ದೊಡ್ಡದು. 5 MB ಗಿಂತ ಚಿಕ್ಕದಾಗಿ ಕಳುಹಿಸಿ.",
  voiceFailed: "ಧ್ವನಿ ಸಂದೇಶ ಕೇಳಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಕಳುಹಿಸಿ ಅಥವಾ ಟೆಕ್ಸ್ಟ್ ಬರೆಯಿರಿ.",
  voiceHint: "ನೀವು ಧ್ವನಿ ಸಂದೇಶವೂ ಕಳುಹಿಸಬಹುದು.",
  todayTitle: "ಇಂದು",
  summaryTitle: "ಇಂದಿನ ಸಾರಾಂಶ",
  sales: "ಮಾರಾಟ",
  expenses: "ಖರ್ಚು",
  profit: "ಲಾಭ",
  entriesLabel: "ನಮೂದುಗಳು",
  topItems: "ಪ್ರಮುಖ ವಸ್ತುಗಳು",
  creditGivenToday: "ಇಂದು ನೀಡಿದ ಉಧಾರ",
  outstandingCredit: "ಒಟ್ಟು ಬಾಕಿ ಉಧಾರ",
  noEntriesToday: "ಇಂದು ಯಾವುದೇ ನಮೂದು ಇಲ್ಲ. ಯಾವಾಗ ಬೇಕಾದರೂ ಮಾರಾಟ ಅಥವಾ ಖರ್ಚು ಕಳುಹಿಸಿ.",
  shopFallback: "ನಿಮ್ಮ ಅಂಗಡಿ",
  dashboardLink: "ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಲಿಂಕ್ 7 ದಿನಗಳವರೆಗೆ ಚೆನ್ನಾಗಿರುತ್ತದೆ.",
  dashboardButton: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ",
  linkExpiredTitle: "ಲಿಂಕ್ ಅವಧಿ ಮುಗಿದಿದೆ",
  linkExpiredBody: "Telegram ನಲ್ಲಿ /dashboard ಕಳುಹಿಸಿ ಹೊಸ ಲಿಂಕ್ ಪಡೆಯಿರಿ.",
  dashboardEmpty: "ಇನ್ನೂ ನಮೂದುಗಳಿಲ್ಲ. Telegram ನಲ್ಲಿ ಮಾರಾಟ ಕಳುಹಿಸಿ.",
  outstanding: "ಬಾಕಿ",
  credit: "ಉಧಾರ",
  recentEntries: "ಇತ್ತೀಚಿನ ನಮೂದುಗಳು",
  downloadCsv: "CSV ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ",
  lastWeekTitle: "ಕಳೆದ 7 ದಿನಗಳು",
  thisMonthTitle: "ಈ ತಿಂಗಳು",
  partyStatement: "{party} ಅವರ ಹಿಸಾಬ",
  partyNotFound: "\"{party}\" ಗಾಗಿ ಯಾವುದೇ ವ್ಯವಹಾರ ಕಂಡುಬಂದಿಲ್ಲ. ಹೆಸರು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
  noTransactions: "ಈ ಅವಧಿಯಲ್ಲಿ ಯಾವುದೇ ವ್ಯವಹಾರವಿಲ್ಲ.",
  weeklyTitle: "ಸಾಪ್ತಾಹಿಕ ವಿಶ್ಲೇಷಣೆ",
  weeklyNoData: "ಕಳೆದ ವಾರ ಯಾವುದೇ ನಮೂದು ಇಲ್ಲ.",
  weeklyDeltaUp: "ಕಳೆದ ವಾರಕ್ಕಿಂತ {pct}% ಹೆಚ್ಚು",
  weeklyDeltaDown: "ಕಳೆದ ವಾರಕ್ಕಿಂತ {pct}% ಕಡಿಮೆ",
  weeklyDeltaFlat: "ಕಳೆದ ವಾರದಷ್ಟೇ",
  weeklyTopItemChanged: "ಪ್ರಮುಖ ವಸ್ತು {prev} ದಿಂದ {current} ಗೆ ಬದಲಾಗಿದೆ",
  weeklyCreditAging: "7 ದಿನಗಳಿಂದ ಹಳೆಯ ಉಧಾರ",
  weeklyPriceChanges: "ಬೆಲೆ ಬದಲಾವಣೆ",
  weeklyUnusualDay: "ಅತ್ಯಂತ ಅಸಾಮಾನ್ಯ ದಿನ: {date} — {amount} ಮಾರಾಟ, ಸರಾಸರಿ {average}",
};

const records: Record<Language, Messages> = { en, hi, kn };

export function t(language: Language): Messages {
  return records[language] ?? en;
}
