import type { AgeProfile } from '../types/research';

export type UiLocale = 'en' | 'he';

export interface LanguagePreference {
  uiLocale: UiLocale;
  /** Output language for the agent (defaults to uiLocale; can be any optional language like 'es', 'fr', 'ar', etc.) */
  outputLanguage: string;
}

export const LANGUAGE_STORAGE_KEY = 'learning_router_language_v1';

export const EXTRA_LANGUAGE_OPTIONS: Array<{ code: string; label: string; native: string }> = [
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'de', label: 'German', native: 'Deutsch' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
  { code: 'pt', label: 'Portuguese', native: 'Português' },
];

export function loadLanguagePreference(): LanguagePreference {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LanguagePreference>;
      const uiLocale: UiLocale = parsed.uiLocale === 'he' ? 'he' : 'en';
      const outputLanguage =
        typeof parsed.outputLanguage === 'string' && parsed.outputLanguage.trim()
          ? parsed.outputLanguage.trim().slice(0, 32)
          : uiLocale;
      return { uiLocale, outputLanguage };
    }
  } catch {
    // Default to English
  }
  return { uiLocale: 'en', outputLanguage: 'en' };
}

export function saveLanguagePreference(pref: LanguagePreference): void {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify(pref));
}

export function getLanguageDisplayName(code: string): string {
  if (code === 'en') return 'English';
  if (code === 'he') return 'Hebrew (עברית)';
  const found = EXTRA_LANGUAGE_OPTIONS.find((l) => l.code === code.toLowerCase());
  return found ? `${found.label} (${found.native})` : code;
}

export function getLanguageShortBadge(pref: LanguagePreference): string {
  if (pref.outputLanguage === 'en') return 'EN';
  if (pref.outputLanguage === 'he') return 'עברית';
  const found = EXTRA_LANGUAGE_OPTIONS.find((l) => l.code === pref.outputLanguage.toLowerCase());
  return found ? found.code.toUpperCase() : pref.outputLanguage.slice(0, 6).toUpperCase();
}

export interface UiCopy {
  brandTitle: string;
  brandTag: string;
  settingsButton: string;
  modeLearning: string;
  modeCuriosity: string;
  toggleModeAria: string;
  channelsConceptA: string;
  channelsConceptB: string;
  conceptALabel: string;
  conceptBLabel: string;
  selectConceptATitle: string;
  selectConceptBTitle: string;
  howItWorks: string;
  howItWorksBodyLead: string;
  howItWorksTwoConcepts: string;
  howItWorksMiddle: string;
  howItWorksThreeChannels: string;
  howItWorksTail: string;
  searchPlaceholder: string;
  routeButton: string;
  routingButton: string;
  ageLabel: string;
  ageOptions: Record<AgeProfile, string>;
  sessionMcpConnected: string;
  sessionByokActive: string;
  sessionDefault: string;
  langMenuTitle: string;
  langPrimaryBadge: string;
  langSecondaryBadge: string;
  langMoreSection: string;
  langCustomPlaceholder: string;
  langApplyCustom: string;
  requiresConfigError: string;
  genericAgentErrorPrefix: string;
  modalChannelHeader: (label: string) => string;
  modalBody: (label: string, desc: string) => string;
  modalConceptLabel: string;
  modalAgeLabel: string;
  modalTargetLabel: string;
  modalOpenExternal: string;
  modalClose: string;
  channelTypeLabels: { read: string; video: string; practice: string };
  settingsHeading: string;
  settingsSubtitle: string;
  settingsConnectionLabel: string;
  settingsMcpHint: string;
  settingsGetKey: (provider: string) => string;
  settingsMcpUrlLabel: string;
  settingsUseLocalMcp: string;
  settingsMcpUrlHint: string;
  settingsMcpToolLabel: string;
  settingsMcpToolHint: string;
  settingsMcpTokenLabel: string;
  settingsMcpTokenPlaceholder: string;
  settingsMcpTokenHint: string;
  settingsInboundMcpTitle: string;
  settingsCopyMcp: string;
  settingsCopied: string;
  settingsApiKeyLabel: (provider: string) => string;
  settingsApiKeyHint: string;
  settingsModelIdLabel: string;
  settingsEndpointLabel: string;
  settingsReset: string;
  settingsOpenAiCompatible: string;
  settingsStatelessBadge: string;
  settingsDisconnect: string;
  settingsTesting: string;
  settingsDiscoverMcp: string;
  settingsTestConnection: string;
  settingsSave: string;
  settingsSavedMcp: (tool: string) => string;
  settingsSavedMcpDefault: string;
  settingsSavedApiKey: (provider: string) => string;
  settingsSavedApiDefault: string;
  settingsCleared: string;
}

export const UI_COPY: Record<UiLocale, UiCopy> = {
  en: {
    brandTitle: 'Learning Router',
    brandTag: '· Learning Session',
    settingsButton: '⚙ AI Model Settings',
    modeLearning: 'Learning Mode',
    modeCuriosity: 'Curiosity Mode',
    toggleModeAria: 'Toggle learning mode',
    channelsConceptA: 'Learning Channels · Concept A',
    channelsConceptB: 'Learning Channels · Concept B',
    conceptALabel: 'Concept A',
    conceptBLabel: 'Concept B',
    selectConceptATitle: 'Start a fresh session from Concept A',
    selectConceptBTitle: 'Start a fresh session from Concept B',
    howItWorks: 'How it works',
    howItWorksBodyLead:
      'Every learning session is fresh and stateless. The question and direct answer are discarded internally, leaving only ',
    howItWorksTwoConcepts: '2 concepts',
    howItWorksMiddle: ' from underlying thought materials and ',
    howItWorksThreeChannels: '3 age-adapted channels',
    howItWorksTail: ' per concept to spark independent curiosity.',
    searchPlaceholder: 'Enter a question or personal insight for a fresh learning session...',
    routeButton: 'Route',
    routingButton: 'Routing...',
    ageLabel: 'Age:',
    ageOptions: {
      elementary: 'Elementary (Grades 1–4)',
      teen: 'Middle / High School',
      adult: 'Student / Adult',
    },
    sessionMcpConnected: 'MCP Connected',
    sessionByokActive: 'BYOK Key Active',
    sessionDefault: 'Learning Session',
    langMenuTitle: 'Interface & Agent Language',
    langPrimaryBadge: 'Primary',
    langSecondaryBadge: 'Secondary',
    langMoreSection: 'Optional Agent Output Language',
    langCustomPlaceholder: 'Other language (e.g. Japanese)...',
    langApplyCustom: 'Set',
    requiresConfigError:
      'To run the learning agent on static hosting, connect an MCP server URL or an Otari / OpenRouter key in ⚙ AI Model Settings.',
    genericAgentErrorPrefix: 'Unable to run the learning agent right now',
    modalChannelHeader: (label) => `External Learning Channel · ${label}`,
    modalBody: (label, desc) =>
      `Opening external "${label}" channel (${desc}) for independent, curiosity-driven learning — zero direct answers and zero hints.`,
    modalConceptLabel: 'Concept:',
    modalAgeLabel: 'Age & Source Filter:',
    modalTargetLabel: 'Destination:',
    modalOpenExternal: 'Open External Source',
    modalClose: 'Close',
    channelTypeLabels: {
      read: 'Read',
      video: 'Video',
      practice: 'Practice',
    },
    settingsHeading: 'AI Model & MCP Settings',
    settingsSubtitle:
      'Connect directly via MCP (no API key needed) or paste your own OpenRouter / Otari key — stored locally in your browser only.',
    settingsConnectionLabel: 'Connection',
    settingsMcpHint: 'Direct agent connection (JSON-RPC 2.0) — no API key required.',
    settingsGetKey: (provider) => `Get an API key at ${provider}`,
    settingsMcpUrlLabel: 'MCP Server URL (Streamable HTTP)',
    settingsUseLocalMcp: 'Use local server',
    settingsMcpUrlHint: 'Paste an external MCP server URL or connect to this site’s built-in /mcp endpoint.',
    settingsMcpToolLabel: 'MCP Tool Name',
    settingsMcpToolHint: 'Click "Discover Tools" to load tools from the MCP server.',
    settingsMcpTokenLabel: 'Token (Optional)',
    settingsMcpTokenPlaceholder: 'Optional',
    settingsMcpTokenHint: 'Only for protected MCP servers',
    settingsInboundMcpTitle:
      'This site’s MCP Server URL (connect from Claude, Cursor, or any external MCP agent)',
    settingsCopyMcp: 'Copy MCP URL',
    settingsCopied: 'Copied',
    settingsApiKeyLabel: (provider) => `Personal API Key (${provider})`,
    settingsApiKeyHint:
      'Stored in localStorage only. Leave empty to use the built-in learning agent (static deploys require MCP or BYOK).',
    settingsModelIdLabel: 'Model ID',
    settingsEndpointLabel: 'Endpoint',
    settingsReset: 'Reset',
    settingsOpenAiCompatible: 'OpenAI-compatible',
    settingsStatelessBadge: 'Stateless zero-history session: questions & direct answers are discarded internally',
    settingsDisconnect: 'Disconnect',
    settingsTesting: 'Testing...',
    settingsDiscoverMcp: 'Discover Tools & Test',
    settingsTestConnection: 'Test Connection',
    settingsSave: 'Save Settings',
    settingsSavedMcp: (tool) => `MCP connection saved locally (${tool}).`,
    settingsSavedMcpDefault: 'MCP settings saved (no external URL — built-in agent active).',
    settingsSavedApiKey: (provider) => `Settings saved locally in your browser for ${provider}.`,
    settingsSavedApiDefault: 'Provider settings saved (no personal key — built-in agent active if available).',
    settingsCleared: 'Personal connection credentials cleared from browser.',
  },
  he: {
    brandTitle: 'מנוע ניתוב למידה',
    brandTag: '· סשן למידה',
    settingsButton: '⚙ AI Model Settings',
    modeLearning: 'מצב למידה',
    modeCuriosity: 'מצב סקרנות',
    toggleModeAria: 'החלף מצב למידה',
    channelsConceptA: 'ערוצי למידה · מושג א׳',
    channelsConceptB: 'ערוצי למידה · מושג ב׳',
    conceptALabel: 'מושג א׳',
    conceptBLabel: 'מושג ב׳',
    selectConceptATitle: 'סשן חדש מתוך מושג א׳',
    selectConceptBTitle: 'סשן חדש מתוך מושג ב׳',
    howItWorks: 'איך זה עובד?',
    howItWorksBodyLead:
      'כל סשן למידה הוא חדש וללא תיעוד. השאלה והתשובה נמחקות פנימית, ונשארים רק ',
    howItWorksTwoConcepts: '2 מושגים',
    howItWorksMiddle: ' מחומרי המחשבה ו-',
    howItWorksThreeChannels: '3 ערוצי למידה',
    howItWorksTail: ' מותאמי גיל לפיתוח סקרנות.',
    searchPlaceholder: 'הזן שאלה או תובנה אישית לסשן למידה חדש...',
    routeButton: 'פרק',
    routingButton: 'מנתב...',
    ageLabel: 'גיל:',
    ageOptions: {
      elementary: 'יסודי (א׳–ד׳)',
      teen: 'חטיבה / תיכון',
      adult: 'סטודנט / מבוגר',
    },
    sessionMcpConnected: 'MCP מחובר',
    sessionByokActive: 'מפתח פעיל (BYOK)',
    sessionDefault: 'סשן למידה',
    langMenuTitle: 'שפת ממשק וסוכן',
    langPrimaryBadge: 'ראשית',
    langSecondaryBadge: 'משנית',
    langMoreSection: 'אופציה לשפת פלט נוספת לסוכן',
    langCustomPlaceholder: 'שפה נוספת (למשל Italian)...',
    langApplyCustom: 'בחר',
    requiresConfigError:
      'להפעלת סוכן הלמידה בפריסה סטטית, חבר קישור MCP או מפתח Otari/OpenRouter ב-⚙ AI Model Settings.',
    genericAgentErrorPrefix: 'לא ניתן להפעיל את סוכן הלמידה כרגע',
    modalChannelHeader: (label) => `ערוץ למידה חיצוני · ${label}`,
    modalBody: (label, desc) =>
      `הערוץ נפתח החוצה אל "${label}" (${desc}) להמשך למידה עצמאית מתוך סקרנות — ללא תשובות וללא רמזים.`,
    modalConceptLabel: 'מושג ללמידה:',
    modalAgeLabel: 'התאמת גיל וסינון:',
    modalTargetLabel: 'יעד חיצוני:',
    modalOpenExternal: 'פתח מקור חיצוני',
    modalClose: 'סגור',
    channelTypeLabels: {
      read: 'קריאה',
      video: 'וידאו',
      practice: 'התנסות',
    },
    settingsHeading: 'הגדרות מודל ו-MCP · AI Model Settings',
    settingsSubtitle:
      'חיבור סוכן ישיר דרך MCP (ללא מפתח API) או מפתח אישי ב-OpenRouter / Otari — נשמר בדפדפן בלבד.',
    settingsConnectionLabel: 'סוג חיבור (Connection)',
    settingsMcpHint: 'חיבור סוכנים ישיר (JSON-RPC 2.0) — ללא צורך במפתח API.',
    settingsGetKey: (provider) => `הפקת מפתח ב-${provider}`,
    settingsMcpUrlLabel: 'כתובת שרת MCP (Streamable HTTP)',
    settingsUseLocalMcp: 'השתמש בשרת המקומי',
    settingsMcpUrlHint: 'הדבק קישור MCP חיצוני או התחבר לשרת ה-MCP של האתר.',
    settingsMcpToolLabel: 'שם כלי MCP (Tool)',
    settingsMcpToolHint: 'לחץ "גלה כלים" כדי לשלוף רשימה משרת ה-MCP.',
    settingsMcpTokenLabel: 'Token (אופציונלי)',
    settingsMcpTokenPlaceholder: 'לא חובה',
    settingsMcpTokenHint: 'לשרתי MCP מוגנים בלבד',
    settingsInboundMcpTitle:
      'קישור שרת ה-MCP של מנוע הלמידה (לחיבור מתוך Claude / Cursor / סוכן חיצוני)',
    settingsCopyMcp: 'העתק קישור MCP',
    settingsCopied: 'הועתק',
    settingsApiKeyLabel: (provider) => `מפתח API אישי (${provider})`,
    settingsApiKeyHint:
      'נשמר בדפדפן בלבד. ריק = סוכן הלמידה המובנה (בפריסה סטטית נדרש מפתח או MCP).',
    settingsModelIdLabel: 'מזהה מודל (Model ID)',
    settingsEndpointLabel: 'Endpoint',
    settingsReset: 'איפוס',
    settingsOpenAiCompatible: 'תואם OpenAI API',
    settingsStatelessBadge: 'סשן נקי ללא תיעוד: השאלה והתשובה נמחקות פנימית',
    settingsDisconnect: 'נתק חיבור',
    settingsTesting: 'בודק חיבור...',
    settingsDiscoverMcp: 'גלה כלים ובדוק חיבור',
    settingsTestConnection: 'בדוק חיבור',
    settingsSave: 'שמור הגדרות',
    settingsSavedMcp: (tool) => `חיבור ה-MCP נשמר בדפדפן (${tool}).`,
    settingsSavedMcpDefault: 'הגדרות MCP נשמרו (ללא כתובת חיצונית — יופעל סוכן הלמידה המובנה).',
    settingsSavedApiKey: (provider) => `ההגדרות נשמרו מקומית בדפדפן עבור ${provider}.`,
    settingsSavedApiDefault: 'הגדרות הספק נשמרו (ללא מפתח אישי — יופעל סוכן הלמידה המובנה אם זמין).',
    settingsCleared: 'פרטי החיבור האישיים נוקו מהדפדפן.',
  },
};
