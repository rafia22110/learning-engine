import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  BookOpen,
  BrainCircuit,
  Check,
  ChevronDown,
  FlaskConical,
  Gamepad2,
  Globe,
  GraduationCap,
  KeyRound,
  Loader2,
  Mic,
  MicOff,
  PlayCircle,
  Search,
} from 'lucide-react';
import type {
  ActiveBoardState,
  AgeProfile,
  ModelSettings,
  ResearchBoardPayload,
  ResearchChannel,
} from './types/research';
import { buildStarterBoardPayload } from './lib/scenarios';
import {
  adaptBoardForAgeAndLocale,
  clearStoredCredentials,
  getActiveProviderDisplayLabel,
  isCustomAgentConfigured,
  loadModelSettings,
  runLearningAgent,
  sanitizeBoardPayload,
  saveModelSettings,
} from './lib/agenticRouter';
import {
  EXTRA_LANGUAGE_OPTIONS,
  UI_COPY,
  getLanguageShortBadge,
  loadLanguagePreference,
  saveLanguagePreference,
  type LanguagePreference,
  type UiLocale,
} from './lib/i18n';
import { SettingsPanel } from './components/SettingsPanel';
import { RoutingModal, type ActiveRoutePreview } from './components/RoutingModal';

function makeInitialBoard(ageProfile: AgeProfile, uiLocale: UiLocale): ActiveBoardState {
  const payload = buildStarterBoardPayload(ageProfile, uiLocale);
  const clean = sanitizeBoardPayload(payload, ageProfile, uiLocale);
  return {
    sessionId: 1,
    conceptA: clean.conceptA as ActiveBoardState['conceptA'],
    conceptB: clean.conceptB as ActiveBoardState['conceptB'],
    source: 'preset',
    presetIndex: 0,
  };
}

function getChannelIcon(type: ResearchChannel['type'], ageProfile: AgeProfile) {
  if (type === 'read') return BookOpen;
  if (type === 'video') return PlayCircle;
  if (ageProfile === 'elementary') return Gamepad2;
  if (ageProfile === 'adult') return GraduationCap;
  return FlaskConical;
}

export default function App() {
  const [langPref, setLangPref] = useState<LanguagePreference>(() => loadLanguagePreference());
  const [ageProfile, setAgeProfile] = useState<AgeProfile>('teen');
  const [board, setBoard] = useState<ActiveBoardState>(() =>
    makeInitialBoard('teen', loadLanguagePreference().uiLocale)
  );
  const [isInquiryMode, setIsInquiryMode] = useState(true);
  const [isSwitching, setIsSwitching] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const [routeNotice, setRouteNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [selectedSide, setSelectedSide] = useState<'A' | 'B' | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [customLangInput, setCustomLangInput] = useState('');
  const [modelSettings, setModelSettings] = useState<ModelSettings>(() => loadModelSettings());
  const [activePreview, setActivePreview] = useState<ActiveRoutePreview | null>(null);

  const ageRef = useRef(ageProfile);
  const boardRef = useRef(board);
  const selectedSideRef = useRef(selectedSide);
  const inquiryRef = useRef(isInquiryMode);
  const settingsRef = useRef(modelSettings);
  const langRef = useRef(langPref);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const sessionCounterRef = useRef(1);

  const copy = UI_COPY[langPref.uiLocale];
  const isRtl = langPref.uiLocale === 'he';

  useEffect(() => {
    ageRef.current = ageProfile;
  }, [ageProfile]);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  useEffect(() => {
    selectedSideRef.current = selectedSide;
  }, [selectedSide]);

  useEffect(() => {
    inquiryRef.current = isInquiryMode;
  }, [isInquiryMode]);

  useEffect(() => {
    settingsRef.current = modelSettings;
  }, [modelSettings]);

  useEffect(() => {
    langRef.current = langPref;
    document.documentElement.lang = langPref.uiLocale;
    document.documentElement.dir = langPref.uiLocale === 'he' ? 'rtl' : 'ltr';
  }, [langPref]);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [langMenuOpen]);

  /**
   * Starts a brand-new stateless session. Erases previous concepts completely (zero history).
   */
  const commitFreshSession = useCallback((nextBoard: ActiveBoardState) => {
    setIsSwitching(true);
    setSelectedSide(null);
    window.setTimeout(() => {
      setBoard(nextBoard);
      setIsSwitching(false);
    }, 150);
  }, []);

  /**
   * Core handler wired directly to window.renderResearchBoard(payload) via site-actions.js.
   * Discards any question/history and renders strictly 2 standalone concepts + 3 channels each.
   */
  const applyRenderedPayload = useCallback(
    (
      payload: ResearchBoardPayload,
      meta: { source: ActiveBoardState['source']; presetIndex: number } = {
        source: 'external-agent',
        presetIndex: -1,
      }
    ) => {
      const clean = sanitizeBoardPayload(payload, ageRef.current, langRef.current.outputLanguage);
      sessionCounterRef.current += 1;
      const nextBoard: ActiveBoardState = {
        sessionId: sessionCounterRef.current,
        conceptA: clean.conceptA as ActiveBoardState['conceptA'],
        conceptB: clean.conceptB as ActiveBoardState['conceptB'],
        source: meta.source,
        presetIndex: meta.presetIndex,
      };
      commitFreshSession(nextBoard);
    },
    [commitFreshSession]
  );

  const pendingMetaRef = useRef<{ source: ActiveBoardState['source']; presetIndex: number } | null>(
    null
  );

  const dispatchViaRenderHook = useCallback(
    (
      payload: ResearchBoardPayload,
      meta: { source: ActiveBoardState['source']; presetIndex: number }
    ) => {
      pendingMetaRef.current = meta;
      if (typeof window.renderResearchBoard === 'function') {
        window.renderResearchBoard(payload);
      } else {
        applyRenderedPayload(payload, meta);
        pendingMetaRef.current = null;
      }
    },
    [applyRenderedPayload]
  );

  /**
   * Stateless routing: every input or checkmark click runs the real Silent-Reasoning Learning Agent
   * as a completely fresh session (zero word-chopping fallback, zero history).
   */
  const runFreshSessionRouting = useCallback(
    async (inputText: string) => {
      const trimmed = inputText.trim();
      if (!trimmed) return;
      setRouteNotice(null);
      setIsRouting(true);

      try {
        const { payload, source } = await runLearningAgent(
          trimmed,
          ageRef.current,
          settingsRef.current,
          langRef.current.outputLanguage
        );
        dispatchViaRenderHook(payload, { source, presetIndex: -1 });
      } catch (err) {
        const activeCopy = UI_COPY[langRef.current.uiLocale];
        if (err instanceof Error && err.message === 'REQUIRES_AGENT_CONFIG') {
          setRouteNotice(activeCopy.requiresConfigError);
          setSettingsOpen(true);
        } else {
          const reason = err instanceof Error ? err.message : 'Connection error';
          setRouteNotice(`${activeCopy.genericAgentErrorPrefix} (${reason}).`);
        }
      } finally {
        setIsRouting(false);
      }
    },
    [dispatchViaRenderHook]
  );

  /**
   * Clicking the green checkmark selects/toggles a concept cube as the context anchor
   * for the learner's next question. It NEVER triggers routing on its own — routing
   * happens exclusively when the learner submits their own question via the Search bar.
   */
  const handleSelectConcept = useCallback(async (side: 'A' | 'B') => {
    setSelectedSide((prev) => (prev === side ? null : side));
  }, []);

  const handleAgeChange = useCallback((nextAge: AgeProfile) => {
    setAgeProfile(nextAge);
    setBoard((prev) =>
      adaptBoardForAgeAndLocale(
        prev,
        nextAge,
        langRef.current.uiLocale,
        langRef.current.outputLanguage
      )
    );
  }, []);

  const applyLanguagePreference = useCallback((next: LanguagePreference) => {
    saveLanguagePreference(next);
    setLangPref(next);
    setLangMenuOpen(false);
    setRouteNotice(null);
    setBoard((prev) =>
      adaptBoardForAgeAndLocale(prev, ageRef.current, next.uiLocale, next.outputLanguage)
    );
  }, []);

  const handleApplyCustomLanguage = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customLangInput.trim().slice(0, 32);
    if (!cleaned) return;
    applyLanguagePreference({
      uiLocale: 'en',
      outputLanguage: cleaned,
    });
    setCustomLangInput('');
  };

  // Wire React app to /site-actions.js and window.renderResearchBoard(payload)
  useEffect(() => {
    const bindBridge = () => {
      if (!window.SiteActions) return;
      window.SiteActions.bindAppBridge({
        renderResearchBoard: (payload: ResearchBoardPayload) => {
          const meta = pendingMetaRef.current || {
            source: 'external-agent' as const,
            presetIndex: -1,
          };
          pendingMetaRef.current = null;
          applyRenderedPayload(payload, meta);
        },
        getState: () => ({
          ageProfile: ageRef.current,
          language: langRef.current.outputLanguage,
          stateless: true,
        }),
        setAgeProfile: (age: AgeProfile) => handleAgeChange(age),
        selectConcept: (side: 'A' | 'B') => handleSelectConcept(side),
        routeQuestion: (q: string) => runFreshSessionRouting(q),
      });
    };

    bindBridge();
    window.addEventListener('agentic-web:actions-ready', bindBridge);

    return () => {
      window.removeEventListener('agentic-web:actions-ready', bindBridge);
      window.SiteActions?.unbindAppBridge();
    };
  }, [applyRenderedPayload, handleAgeChange, handleSelectConcept, runFreshSessionRouting]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = searchQuery.trim();
    const cubeText =
      selectedSide === 'A'
        ? board.conceptA.title
        : selectedSide === 'B'
          ? board.conceptB.title
          : '';
    if ((!val && !cubeText) || isRouting) return;
    // All 3 modes supported: question only, cube + question, or cube alone
    const freshQuery = cubeText && val ? `${cubeText} — ${val}` : cubeText || val;
    setSearchQuery('');
    setSelectedSide(null);
    await runFreshSessionRouting(freshQuery);
  };

  const handleToggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (typeof SpeechRec !== 'function') {
      setRouteNotice(
        isRtl
          ? 'זיהוי קולי אינו נתמך בדפדפן זה (נתמך ב-Chrome / Edge).'
          : 'Voice input is not supported in this browser (try Chrome or Edge).'
      );
      return;
    }
    try {
      const recognition = new (SpeechRec as new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      })();
      recognition.lang = langRef.current.uiLocale === 'he' ? 'he-IL' : 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((r) => r[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) {
          setSearchQuery(transcript);
        }
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
      setRouteNotice(null);
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSaveSettings = (next: ModelSettings) => {
    saveModelSettings(next);
    setModelSettings(next);
    setRouteNotice(null);
  };

  const handleClearCredentials = () => {
    const next = clearStoredCredentials(modelSettings);
    setModelSettings(next);
  };

  const hasCustomAgent = isCustomAgentConfigured(modelSettings);

  const renderChannelCard = (
    channel: ResearchChannel,
    conceptTitle: string,
    side: 'A' | 'B',
    index: number
  ) => {
    const Icon = getChannelIcon(channel.type, ageProfile);
    const isSky = side === 'A';
    const borderHover = isSky ? 'hover:border-sky-400/40' : 'hover:border-indigo-400/40';
    const iconBg = isSky
      ? 'bg-sky-500/15 text-sky-400 border-sky-500/25'
      : 'bg-indigo-500/15 text-indigo-400 border-indigo-500/25';

    return (
      <button
        key={`${board.sessionId}-${side}-${channel.type}-${index}`}
        type="button"
        onClick={() => setActivePreview({ channel, conceptTitle, side })}
        className={`w-full liquid-glass-card rounded-2xl p-4 flex items-center gap-3.5 text-start cursor-pointer ${borderHover} group`}
      >
        <div
          className={`w-11 h-11 rounded-xl ${iconBg} border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-100 truncate">{channel.title}</h3>
            {isRtl ? (
              <ArrowUpLeft className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-200 transition-colors shrink-0" />
            ) : (
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-200 transition-colors shrink-0" />
            )}
          </div>
          <p className="text-xs text-slate-400 truncate mt-0.5">{channel.desc}</p>
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-screen flex flex-col justify-between relative overflow-hidden">
      {/* Custom Brand Backdrop (RAFAEL/A CVART) */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-0 flex items-center justify-center pointer-events-none select-none transition-opacity duration-500 ${
          isRouting ? 'opacity-30' : 'opacity-[0.16]'
        }`}
      >
        <img
          src="/bg-brand.png"
          alt=""
          className="w-[min(82vw,760px)] max-h-[70vh] object-contain drop-shadow-[0_0_48px_rgba(56,189,248,0.28)]"
        />
      </div>

      {/* Top Glassmorphic Header Bar */}
      <header className="w-full px-4 sm:px-8 pt-4 pb-2 z-30">
        <div className="max-w-7xl mx-auto liquid-glass rounded-2xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Brand & Custom RAFAEL/A Learning Router Logo */}
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="RAFAEL/A Learning Router Logo"
              className="w-11 h-11 rounded-xl border border-sky-400/35 shadow-md shadow-sky-500/20 object-cover shrink-0"
            />
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm sm:text-base tracking-wide text-slate-100 whitespace-nowrap">
                {copy.brandTitle}
              </span>
              <span className="hidden sm:inline text-xs text-emerald-300/90 font-medium whitespace-nowrap">
                {copy.brandTag}
              </span>
            </div>
          </div>

          {/* Language Switcher + Collapsible AI Model Settings + Top Toggle Switch */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Compact Language Switcher (English primary, Hebrew secondary, optional extra agent languages) */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setLangMenuOpen((prev) => !prev)}
                aria-expanded={langMenuOpen}
                aria-haspopup="menu"
                aria-label={copy.langMenuTitle}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  langMenuOpen
                    ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                    : 'bg-slate-900/60 border-white/10 text-slate-300 hover:text-white hover:border-white/20'
                }`}
              >
                <Globe className="w-3.5 h-3.5 text-sky-400" />
                <span>{getLanguageShortBadge(langPref)}</span>
                <ChevronDown
                  className={`w-3 h-3 text-slate-400 transition-transform ${
                    langMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {langMenuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 mt-2 w-64 liquid-glass rounded-2xl p-3 border border-white/15 shadow-2xl z-50"
                >
                  <div className="text-[11px] font-semibold text-slate-400 px-2 pb-2">
                    {copy.langMenuTitle}
                  </div>

                  {/* Primary: English */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      applyLanguagePreference({ uiLocale: 'en', outputLanguage: 'en' })
                    }
                    className={`w-full px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      langPref.uiLocale === 'en' && langPref.outputLanguage === 'en'
                        ? 'bg-sky-500/15 text-sky-200 border border-sky-400/30'
                        : 'text-slate-200 hover:bg-slate-800/70 border border-transparent'
                    }`}
                  >
                    <span className="font-semibold">English</span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-[10px] text-emerald-300/90">
                        {copy.langPrimaryBadge}
                      </span>
                      {langPref.uiLocale === 'en' && langPref.outputLanguage === 'en' && (
                        <Check className="w-3.5 h-3.5 text-sky-400" />
                      )}
                    </span>
                  </button>

                  {/* Secondary: Hebrew */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      applyLanguagePreference({ uiLocale: 'he', outputLanguage: 'he' })
                    }
                    className={`w-full mt-1 px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      langPref.uiLocale === 'he' && langPref.outputLanguage === 'he'
                        ? 'bg-sky-500/15 text-sky-200 border border-sky-400/30'
                        : 'text-slate-200 hover:bg-slate-800/70 border border-transparent'
                    }`}
                  >
                    <span className="font-semibold">עברית (Hebrew)</span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">
                        {copy.langSecondaryBadge}
                      </span>
                      {langPref.uiLocale === 'he' && langPref.outputLanguage === 'he' && (
                        <Check className="w-3.5 h-3.5 text-sky-400" />
                      )}
                    </span>
                  </button>

                  {/* Lightweight Optional Agent Output Languages */}
                  <div className="mt-2.5 pt-2.5 border-t border-white/10">
                    <div className="text-[11px] text-slate-400 px-2 pb-1.5">
                      {copy.langMoreSection}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {EXTRA_LANGUAGE_OPTIONS.map((opt) => {
                        const active =
                          langPref.outputLanguage.toLowerCase() === opt.code.toLowerCase();
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            role="menuitem"
                            onClick={() =>
                              applyLanguagePreference({
                                uiLocale: 'en',
                                outputLanguage: opt.code,
                              })
                            }
                            className={`px-2 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-1 transition-colors cursor-pointer ${
                              active
                                ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/40'
                                : 'text-slate-300 hover:bg-slate-800/70 border border-transparent'
                            }`}
                          >
                            <span className="truncate">{opt.native}</span>
                            {active && <Check className="w-3 h-3 text-indigo-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    <form onSubmit={handleApplyCustomLanguage} className="mt-2 flex gap-1.5">
                      <input
                        type="text"
                        value={customLangInput}
                        onChange={(e) => setCustomLangInput(e.target.value)}
                        placeholder={copy.langCustomPlaceholder}
                        className="flex-1 min-w-0 bg-slate-950/75 border border-white/10 focus:border-sky-400/50 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!customLangInput.trim()}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-40 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copy.langApplyCustom}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-expanded={settingsOpen}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                settingsOpen || hasCustomAgent
                  ? 'bg-sky-500/15 border-sky-400/40 text-sky-200 hover:bg-sky-500/25'
                  : 'bg-slate-900/60 border-white/10 text-slate-300 hover:text-white hover:border-white/20'
              }`}
            >
              <span>{copy.settingsButton}</span>
            </button>

            <div className="flex items-center gap-2.5">
              <span
                className={`text-xs font-medium hidden sm:inline whitespace-nowrap ${
                  isInquiryMode ? 'text-emerald-300' : 'text-indigo-300'
                }`}
              >
                {isInquiryMode ? copy.modeLearning : copy.modeCuriosity}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isInquiryMode}
                aria-label={copy.toggleModeAria}
                onClick={() => setIsInquiryMode((v) => !v)}
                className={`relative w-14 h-7 rounded-full p-0.5 transition-colors duration-200 flex items-center cursor-pointer border ${
                  isInquiryMode
                    ? 'bg-emerald-500/25 border-emerald-500/50'
                    : 'bg-indigo-500/25 border-indigo-500/50'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full shadow-lg transform transition-transform duration-200 ${
                    isInquiryMode
                      ? `bg-emerald-400 shadow-emerald-500/40 ${isRtl ? 'translate-x-0' : 'translate-x-7'}`
                      : `bg-indigo-400 shadow-indigo-500/40 ${isRtl ? '-translate-x-7' : 'translate-x-0'}`
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Collapsible AI Model & MCP Settings Panel */}
      <SettingsPanel
        isOpen={settingsOpen}
        settings={modelSettings}
        uiLocale={langPref.uiLocale}
        onSave={handleSaveSettings}
        onClearCredentials={handleClearCredentials}
        onClose={() => setSettingsOpen(false)}
      />

      {routeNotice && (
        <div className="w-full px-4 sm:px-8 pt-2">
          <p
            role="status"
            className="max-w-3xl mx-auto text-center text-xs sm:text-sm text-amber-200 bg-amber-500/15 border border-amber-400/40 rounded-xl px-4 py-2"
          >
            {routeNotice}
          </p>
        </div>
      )}

      {/* Main Visual Grid: 3 Columns (Cards A | 2 Center Cubes A & B | Cards B) */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 flex items-center relative">
        {isRouting && (
          <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
            <div className="liquid-glass rounded-2xl px-5 py-3 border border-sky-400/40 shadow-2xl flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-sky-400 animate-spin" />
              <span className="text-sm font-semibold text-sky-100">
                {isRtl ? 'גוזר מחשבה ובונה 2 כיווני חקירה...' : 'Slicing thought material into 2 paths...'}
              </span>
            </div>
          </div>
        )}
        <div
          className={`w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-center fade-switch ${
            isRouting ? 'routing-pulse' : isSwitching ? 'switching' : ''
          }`}
        >
          {/* Concept A Channels Column */}
          <section className="lg:col-span-3 flex flex-col gap-3.5 order-2 lg:order-1">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-sky-400 tracking-wide">
                {copy.channelsConceptA}
              </span>
            </div>
            <div className="flex flex-col gap-3">
              {board.conceptA.channels
                .slice(0, 3)
                .map((ch, idx) => renderChannelCard(ch, board.conceptA.title, 'A', idx))}
            </div>
          </section>

          {/* Center Area: Exactly 2 Symmetric Central Concept Cubes (A & B) */}
          <section className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6 order-1 lg:order-2 my-2 lg:my-0">
            {/* Concept Cube A */}
            <div className="flex flex-col items-center gap-4">
              <div
                className={`w-full liquid-glass rounded-3xl p-6 sm:p-7 flex flex-col items-center justify-center text-center min-h-[230px] sm:min-h-[260px] border-t-2 border-t-sky-400/50 relative overflow-hidden group transition-all ${
                  selectedSide === 'A'
                    ? 'ring-2 ring-emerald-400/75 shadow-lg shadow-emerald-900/30'
                    : ''
                }`}
              >
                <div className="absolute -top-12 -right-12 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl group-hover:bg-sky-500/20 transition-colors pointer-events-none" />

                <span className="text-xs tracking-wide text-sky-400/90 font-semibold mb-4">
                  {copy.conceptALabel}
                </span>

                <div className="w-20 h-20 hex-badge bg-gradient-to-br from-sky-500/20 to-indigo-500/20 border border-sky-400/40 flex items-center justify-center mb-4 shadow-lg shadow-sky-900/30">
                  <span className="text-xl font-extrabold text-sky-200 tracking-wider">DC-A</span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug text-balance">
                  {board.conceptA.title}
                </h2>
                <p className="text-xs text-slate-400 mt-2">{board.conceptA.tag}</p>
              </div>

              <button
                type="button"
                disabled={isRouting}
                aria-pressed={selectedSide === 'A'}
                onClick={() => handleSelectConcept('A')}
                title={copy.selectConceptATitle}
                aria-label={`${copy.conceptALabel}: ${board.conceptA.title}`}
                className={`w-12 h-12 rounded-full disabled:opacity-50 border flex items-center justify-center transition-all duration-200 shadow-lg cursor-pointer ${
                  selectedSide === 'A'
                    ? 'bg-emerald-500 border-emerald-300 text-slate-950 scale-105 shadow-emerald-500/40'
                    : 'bg-emerald-500/15 hover:bg-emerald-500 border-emerald-500/40 text-emerald-400 hover:text-slate-950 shadow-emerald-900/20 hover:scale-105'
                }`}
              >
                <Check className="w-6 h-6 stroke-[2.5]" />
              </button>
            </div>

            {/* Concept Cube B */}
            <div className="flex flex-col items-center gap-4">
              <div
                className={`w-full liquid-glass rounded-3xl p-6 sm:p-7 flex flex-col items-center justify-center text-center min-h-[230px] sm:min-h-[260px] border-t-2 border-t-indigo-400/50 relative overflow-hidden group transition-all ${
                  selectedSide === 'B'
                    ? 'ring-2 ring-emerald-400/75 shadow-lg shadow-emerald-900/30'
                    : ''
                }`}
              >
                <div className="absolute -top-12 -left-12 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl group-hover:bg-indigo-500/20 transition-colors pointer-events-none" />

                <span className="text-xs tracking-wide text-indigo-400/90 font-semibold mb-4">
                  {copy.conceptBLabel}
                </span>

                <div className="w-20 h-20 hex-badge bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-400/40 flex items-center justify-center mb-4 shadow-lg shadow-indigo-900/30">
                  <span className="text-xl font-extrabold text-indigo-200 tracking-wider">DC-B</span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug text-balance">
                  {board.conceptB.title}
                </h2>
                <p className="text-xs text-slate-400 mt-2">{board.conceptB.tag}</p>
              </div>

              <button
                type="button"
                disabled={isRouting}
                aria-pressed={selectedSide === 'B'}
                onClick={() => handleSelectConcept('B')}
                title={copy.selectConceptBTitle}
                aria-label={`${copy.conceptBLabel}: ${board.conceptB.title}`}
                className={`w-12 h-12 rounded-full disabled:opacity-50 border flex items-center justify-center transition-all duration-200 shadow-lg cursor-pointer ${
                  selectedSide === 'B'
                    ? 'bg-emerald-500 border-emerald-300 text-slate-950 scale-105 shadow-emerald-500/40'
                    : 'bg-emerald-500/15 hover:bg-emerald-500 border-emerald-500/40 text-emerald-400 hover:text-slate-950 shadow-emerald-900/20 hover:scale-105'
                }`}
              >
                <Check className="w-6 h-6 stroke-[2.5]" />
              </button>
            </div>
          </section>

          {/* Concept B Channels Column */}
          <section className="lg:col-span-3 flex flex-col gap-3.5 order-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-indigo-400 tracking-wide">
                {copy.channelsConceptB}
              </span>
            </div>
            <div className="flex flex-col gap-3">
              {board.conceptB.channels
                .slice(0, 3)
                .map((ch, idx) => renderChannelCard(ch, board.conceptB.title, 'B', idx))}
            </div>
          </section>
        </div>
      </main>

      {/* Bottom Control Dock */}
      <footer className="w-full px-4 sm:px-8 pb-5 pt-2 z-20">
        <div className="max-w-4xl mx-auto flex flex-col gap-3">
          {/* Help Tooltip Row */}
          <div className="flex justify-center">
            <div
              tabIndex={0}
              className="tooltip-wrap relative inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 cursor-help transition-colors outline-none"
            >
              <span className="w-5 h-5 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center text-[11px] font-bold">
                ?
              </span>
              <span>{copy.howItWorks}</span>
              <div className="tooltip-box absolute bottom-7 left-1/2 -translate-x-1/2 w-72 sm:w-80 liquid-glass rounded-xl p-3 text-center text-xs text-slate-200 leading-relaxed shadow-2xl pointer-events-none z-50">
                {copy.howItWorksBodyLead}
                <strong>{copy.howItWorksTwoConcepts}</strong>
                {copy.howItWorksMiddle}
                <strong>{copy.howItWorksThreeChannels}</strong>
                {copy.howItWorksTail}
              </div>
            </div>
          </div>

          {/* Bottom Search Input Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="liquid-glass rounded-2xl p-2 flex items-center gap-2 focus-within:border-sky-500/50 transition-colors"
          >
            <div className="ps-3 pe-1 text-slate-400">
              <Search className="w-5 h-5" />
            </div>
            <input
              id="searchInput"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="flex-1 bg-transparent text-white placeholder-slate-400 text-sm sm:text-base outline-none py-2"
            />
            <button
              type="button"
              onClick={handleToggleVoice}
              disabled={isRouting}
              title={isRtl ? 'הפעלה קולית' : 'Voice input'}
              aria-label={isRtl ? 'הפעלה קולית' : 'Voice input'}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-rose-500/25 border-rose-400/60 text-rose-300 animate-pulse'
                  : 'bg-slate-800/70 hover:bg-slate-700/80 border-white/10 text-slate-300 hover:text-sky-300'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="submit"
              disabled={isRouting || (!searchQuery.trim() && !selectedSide)}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-bold text-sm transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isRouting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{copy.routingButton}</span>
                </>
              ) : (
                <>
                  <span>{copy.routeButton}</span>
                  {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </>
              )}
            </button>
          </form>

          {/* Age Selector & Wired Model Settings Triggers */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2">
              <label htmlFor="ageSelector" className="text-xs text-slate-400">
                {copy.ageLabel}
              </label>
              <div className="relative">
                <select
                  id="ageSelector"
                  value={ageProfile}
                  onChange={(e) => handleAgeChange(e.target.value as AgeProfile)}
                  className="liquid-glass-card rounded-xl py-1.5 ps-3 pe-8 text-xs sm:text-sm font-medium text-slate-200 outline-none cursor-pointer appearance-none"
                >
                  <option value="elementary" className="bg-slate-900">
                    {copy.ageOptions.elementary}
                  </option>
                  <option value="teen" className="bg-slate-900">
                    {copy.ageOptions.teen}
                  </option>
                  <option value="adult" className="bg-slate-900">
                    {copy.ageOptions.adult}
                  </option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-400">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex items-center gap-1.5 hover:text-slate-200 transition-colors cursor-pointer"
                title={copy.settingsHeading}
              >
                <KeyRound
                  className={`w-4 h-4 ${hasCustomAgent ? 'text-emerald-400' : 'text-pink-400/80'}`}
                />
                <span>
                  {hasCustomAgent
                    ? modelSettings.provider === 'mcp'
                      ? copy.sessionMcpConnected
                      : copy.sessionByokActive
                    : copy.sessionDefault}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                className="flex items-center gap-1.5 hover:text-slate-200 transition-colors cursor-pointer"
                title={copy.settingsHeading}
              >
                <BrainCircuit className="w-4 h-4 text-emerald-400/80" />
                <span className="font-mono text-[11px]">
                  {getActiveProviderDisplayLabel(modelSettings)}
                </span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* External Routing Preview Modal */}
      <RoutingModal
        preview={activePreview}
        ageProfile={ageProfile}
        uiLocale={langPref.uiLocale}
        onClose={() => setActivePreview(null)}
      />
    </div>
  );
}
