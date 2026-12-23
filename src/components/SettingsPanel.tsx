import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Plug,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { McpToolInfo, ModelProvider, ModelSettings } from '../types/research';
import {
  PROVIDER_DEFAULTS,
  getLocalMcpEndpoint,
  isCustomAgentConfigured,
  testVisitorModelConnection,
} from '../lib/agenticRouter';
import { UI_COPY, type UiLocale } from '../lib/i18n';

interface SettingsPanelProps {
  isOpen: boolean;
  settings: ModelSettings;
  uiLocale: UiLocale;
  onSave: (next: ModelSettings) => void;
  onClearCredentials: () => void;
  onClose: () => void;
}

export function SettingsPanel({
  isOpen,
  settings,
  uiLocale,
  onSave,
  onClearCredentials,
  onClose,
}: SettingsPanelProps) {
  const [draft, setDraft] = useState<ModelSettings>(settings);
  const [showSecret, setShowSecret] = useState(false);
  const [testing, setTesting] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [discoveredTools, setDiscoveredTools] = useState<McpToolInfo[]>([]);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings, isOpen]);

  if (!isOpen) return null;

  const copy = UI_COPY[uiLocale];
  const isMcp = draft.provider === 'mcp';
  const apiProviderConfig =
    draft.provider === 'otari'
      ? PROVIDER_DEFAULTS.otari
      : draft.provider === 'perplexity'
        ? PROVIDER_DEFAULTS.perplexity
        : PROVIDER_DEFAULTS.openrouter;
  const localMcpUrl = getLocalMcpEndpoint();

  const handleProviderChange = (provider: ModelProvider) => {
    if (provider === 'mcp') {
      setDraft((prev) => ({
        ...prev,
        provider: 'mcp',
        mcpToolName: prev.mcpToolName || 'route_learning_concepts',
      }));
    } else {
      const defaults = PROVIDER_DEFAULTS[provider];
      setDraft((prev) => ({
        ...prev,
        provider,
        baseUrl: defaults.baseUrl,
        model: defaults.defaultModel,
      }));
    }
    setStatusMessage(null);
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    if (draft.provider === 'mcp') {
      setStatusMessage({
        type: 'ok',
        text: draft.mcpUrl.trim()
          ? copy.settingsSavedMcp(draft.mcpToolName || 'route_learning_concepts')
          : copy.settingsSavedMcpDefault,
      });
    } else {
      setStatusMessage({
        type: 'ok',
        text: draft.apiKey.trim()
          ? copy.settingsSavedApiKey(apiProviderConfig.label)
          : copy.settingsSavedApiDefault,
      });
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMessage(null);
    const result = await testVisitorModelConnection(draft, uiLocale);
    setTesting(false);
    if (result.tools && result.tools.length > 0) {
      setDiscoveredTools(result.tools);
      if (!result.tools.some((t) => t.name === draft.mcpToolName)) {
        setDraft((prev) => ({ ...prev, mcpToolName: result.tools![0].name }));
      }
    }
    setStatusMessage({
      type: result.ok ? 'ok' : 'error',
      text: result.message,
    });
  };

  const handleUseLocalMcp = () => {
    setDraft((prev) => ({
      ...prev,
      provider: 'mcp',
      mcpUrl: localMcpUrl,
      mcpToolName: 'route_learning_concepts',
      mcpAuthToken: '',
    }));
    setStatusMessage(null);
  };

  const handleCopyLocalMcp = async () => {
    try {
      await navigator.clipboard.writeText(localMcpUrl);
      setCopiedEndpoint(true);
      window.setTimeout(() => setCopiedEndpoint(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleClear = () => {
    onClearCredentials();
    setDraft((prev) => ({
      ...prev,
      apiKey: '',
      mcpUrl: '',
      mcpAuthToken: '',
    }));
    setDiscoveredTools([]);
    setStatusMessage({
      type: 'ok',
      text: copy.settingsCleared,
    });
  };

  const handleResetEndpoint = () => {
    setDraft((prev) => ({
      ...prev,
      baseUrl: apiProviderConfig.baseUrl,
      model: apiProviderConfig.defaultModel,
    }));
  };

  const canTest = isMcp ? Boolean(draft.mcpUrl.trim()) : Boolean(draft.apiKey.trim());

  return (
    <section
      aria-label={copy.settingsHeading}
      className="w-full px-4 sm:px-8 pt-2 pb-1 z-20"
    >
      <div className="max-w-7xl mx-auto liquid-glass rounded-2xl p-5 sm:p-6 border border-sky-400/20">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                {copy.settingsHeading}
              </h2>
              <p className="text-xs text-slate-400">{copy.settingsSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.modalClose}
            className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveSubmit} className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Provider / Connection Mode Selector */}
          <div className="lg:col-span-3 flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300">
              {copy.settingsConnectionLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-slate-900/70 p-1 rounded-xl border border-white/10">
              {(
                [
                  { id: 'otari', label: 'Otari' },
                  { id: 'openrouter', label: 'OpenRouter' },
                  { id: 'perplexity', label: 'Perplexity' },
                  { id: 'mcp', label: 'MCP' },
                ] as const
              ).map((item) => {
                const active = draft.provider === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleProviderChange(item.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            {isMcp ? (
              <span className="text-[11px] text-emerald-300/90 mt-0.5">{copy.settingsMcpHint}</span>
            ) : (
              <a
                href={apiProviderConfig.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 mt-0.5 w-fit"
              >
                <span>{copy.settingsGetKey(apiProviderConfig.label)}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          {isMcp ? (
            <>
              {/* MCP Server URL */}
              <div className="lg:col-span-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="mcp-server-url"
                    className="text-xs font-medium text-slate-300 flex items-center gap-1.5"
                  >
                    <Plug className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{copy.settingsMcpUrlLabel}</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleUseLocalMcp}
                    className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer whitespace-nowrap"
                  >
                    {copy.settingsUseLocalMcp}
                  </button>
                </div>
                <input
                  id="mcp-server-url"
                  type="url"
                  dir="ltr"
                  value={draft.mcpUrl}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, mcpUrl: e.target.value }));
                    setStatusMessage(null);
                  }}
                  placeholder={localMcpUrl}
                  className="w-full bg-slate-950/75 border border-white/10 focus:border-sky-400/50 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-100 placeholder-slate-500 outline-none"
                />
                <span className="text-[11px] text-slate-400">{copy.settingsMcpUrlHint}</span>
              </div>

              {/* MCP Tool Name */}
              <div className="lg:col-span-3 flex flex-col gap-1.5">
                <label htmlFor="mcp-tool-name" className="text-xs font-medium text-slate-300">
                  {copy.settingsMcpToolLabel}
                </label>
                {discoveredTools.length > 0 ? (
                  <select
                    id="mcp-tool-name"
                    dir="ltr"
                    value={draft.mcpToolName}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, mcpToolName: e.target.value }))
                    }
                    className="w-full bg-slate-950/75 border border-white/10 focus:border-sky-400/50 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-100 outline-none cursor-pointer"
                  >
                    {discoveredTools.map((t) => (
                      <option key={t.name} value={t.name} className="bg-slate-900">
                        {t.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="mcp-tool-name"
                    type="text"
                    dir="ltr"
                    value={draft.mcpToolName}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, mcpToolName: e.target.value }))
                    }
                    placeholder="route_learning_concepts"
                    className="w-full bg-slate-950/75 border border-white/10 focus:border-sky-400/50 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-100 placeholder-slate-500 outline-none"
                  />
                )}
                <span className="text-[11px] text-slate-400">{copy.settingsMcpToolHint}</span>
              </div>

              {/* Optional Bearer Token */}
              <div className="lg:col-span-2 flex flex-col gap-1.5">
                <label htmlFor="mcp-auth-token" className="text-xs font-medium text-slate-300">
                  {copy.settingsMcpTokenLabel}
                </label>
                <div className="relative flex items-center" dir="ltr">
                  <input
                    id="mcp-auth-token"
                    type={showSecret ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="off"
                    value={draft.mcpAuthToken}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, mcpAuthToken: e.target.value }))
                    }
                    placeholder={copy.settingsMcpTokenPlaceholder}
                    className="w-full bg-slate-950/75 border border-white/10 focus:border-sky-400/50 rounded-xl pl-3 pr-9 py-2.5 text-xs font-mono text-slate-100 placeholder-slate-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((v) => !v)}
                    aria-label={showSecret ? 'Hide token' : 'Show token'}
                    className="absolute right-2 text-slate-400 hover:text-slate-200 cursor-pointer p-1"
                  >
                    {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <span className="text-[11px] text-slate-500">{copy.settingsMcpTokenHint}</span>
              </div>

              {/* Copyable Inbound MCP Server Endpoint */}
              <div className="lg:col-span-12 rounded-xl bg-slate-900/60 border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-200">
                    {copy.settingsInboundMcpTitle}
                  </div>
                  <div className="text-[11px] font-mono text-sky-300 truncate mt-0.5" dir="ltr">
                    {localMcpUrl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyLocalMcp}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {copiedEndpoint ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{copy.settingsCopied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copy.settingsCopyMcp}</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Visitor API Key Input */}
              <div className="lg:col-span-4 flex flex-col gap-1.5">
                <label
                  htmlFor="visitor-api-key"
                  className="text-xs font-medium text-slate-300 flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-sky-400" />
                  <span>{copy.settingsApiKeyLabel(apiProviderConfig.label)}</span>
                </label>
                <div className="relative flex items-center" dir="ltr">
                  <input
                    id="visitor-api-key"
                    type={showSecret ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    value={draft.apiKey}
                    onChange={(e) => {
                      const val = e.target.value;
                      const trimmed = val.trim();
                      setDraft((prev) => {
                        if (trimmed.startsWith('sk-or-') && prev.provider !== 'openrouter') {
                          return {
                            ...prev,
                            provider: 'openrouter',
                            apiKey: val,
                            baseUrl: PROVIDER_DEFAULTS.openrouter.baseUrl,
                            model: PROVIDER_DEFAULTS.openrouter.defaultModel,
                          };
                        }
                        if (trimmed.startsWith('pplx-') && prev.provider !== 'perplexity') {
                          return {
                            ...prev,
                            provider: 'perplexity',
                            apiKey: val,
                            baseUrl: PROVIDER_DEFAULTS.perplexity.baseUrl,
                            model: PROVIDER_DEFAULTS.perplexity.defaultModel,
                          };
                        }
                        if (trimmed.startsWith('otk_v1_eu_')) {
                          return {
                            ...prev,
                            provider: 'otari',
                            apiKey: val,
                            baseUrl: 'https://eu.api.otari.ai/api/v1',
                            model: PROVIDER_DEFAULTS.otari.defaultModel,
                          };
                        }
                        if (trimmed.startsWith('otk_') && prev.provider !== 'otari') {
                          return {
                            ...prev,
                            provider: 'otari',
                            apiKey: val,
                            baseUrl: PROVIDER_DEFAULTS.otari.baseUrl,
                            model: PROVIDER_DEFAULTS.otari.defaultModel,
                          };
                        }
                        return { ...prev, apiKey: val };
                      });
                      setStatusMessage(null);
                    }}
                    placeholder={apiProviderConfig.keyPlaceholder}
                    className="w-full bg-slate-950/75 border border-white/10 focus:border-sky-400/50 rounded-xl pl-3.5 pr-10 py-2.5 text-xs font-mono text-slate-100 placeholder-slate-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((v) => !v)}
                    aria-label={showSecret ? 'Hide API key' : 'Show API key'}
                    className="absolute right-2.5 text-slate-400 hover:text-slate-200 cursor-pointer p-1"
                  >
                    {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span className="text-[11px] text-slate-400">{copy.settingsApiKeyHint}</span>
              </div>

              {/* Model ID */}
              <div className="lg:col-span-3 flex flex-col gap-1.5">
                <label htmlFor="visitor-model-id" className="text-xs font-medium text-slate-300">
                  {copy.settingsModelIdLabel}
                </label>
                <input
                  id="visitor-model-id"
                  type="text"
                  dir="ltr"
                  value={draft.model}
                  onChange={(e) => setDraft((prev) => ({ ...prev, model: e.target.value }))}
                  list="suggested-agentic-models"
                  className="w-full bg-slate-950/75 border border-white/10 focus:border-sky-400/50 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-100 outline-none"
                />
                <datalist id="suggested-agentic-models">
                  {apiProviderConfig.suggestedModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </datalist>
                <span className="text-[11px] text-slate-400 truncate" dir="ltr">
                  {draft.baseUrl}
                </span>
              </div>

              {/* Base URL */}
              <div className="lg:col-span-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="visitor-base-url" className="text-xs font-medium text-slate-300">
                    {copy.settingsEndpointLabel}
                  </label>
                  <button
                    type="button"
                    onClick={handleResetEndpoint}
                    title={copy.settingsReset}
                    className="text-[11px] text-slate-400 hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{copy.settingsReset}</span>
                  </button>
                </div>
                <input
                  id="visitor-base-url"
                  type="url"
                  dir="ltr"
                  value={draft.baseUrl}
                  onChange={(e) => setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))}
                  className="w-full bg-slate-950/75 border border-white/10 focus:border-sky-400/50 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-100 outline-none"
                />
                <span className="text-[11px] text-slate-500">{copy.settingsOpenAiCompatible}</span>
              </div>
            </>
          )}

          {/* Action Row & Open Agentic Web Spec Links */}
          <div className="lg:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{copy.settingsStatelessBadge}</span>
              </span>
              <span aria-hidden="true">·</span>
              <a
                href="/mcp"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-sky-300 underline decoration-slate-600 underline-offset-2 font-mono"
              >
                /mcp
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/agent-manifest.json"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-sky-300 underline decoration-slate-600 underline-offset-2 font-mono"
              >
                agent-manifest.json
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/site-actions.js"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-sky-300 underline decoration-slate-600 underline-offset-2 font-mono"
              >
                site-actions.js
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isCustomAgentConfigured(settings) && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-xs font-medium text-slate-300 hover:text-rose-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{copy.settingsDisconnect}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleTest}
                disabled={testing || !canTest}
                className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed border border-white/10 text-xs font-medium text-slate-200 cursor-pointer transition-colors whitespace-nowrap"
              >
                {testing
                  ? copy.settingsTesting
                  : isMcp
                    ? copy.settingsDiscoverMcp
                    : copy.settingsTestConnection}
              </button>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors whitespace-nowrap"
              >
                {copy.settingsSave}
              </button>
            </div>
          </div>

          {statusMessage && (
            <div
              role="status"
              className={`lg:col-span-12 rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 border ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              }`}
            >
              {statusMessage.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
