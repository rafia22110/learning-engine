import type {
  ActiveBoardState,
  AgeProfile,
  McpToolInfo,
  ModelProvider,
  ModelSettings,
  ResearchBoardPayload,
  ResearchChannel,
} from '../types/research';
import type { UiLocale } from './i18n';
import {
  type AcademicDomain,
  buildCuratedPracticeChannel,
  buildCuratedReadChannel,
  buildCuratedVideoChannel,
  detectAcademicDomain,
  enforceAgeSafeUrl,
} from './curatedSources';
import { buildStarterBoardPayload } from './scenarios';

export const SETTINGS_STORAGE_KEY = 'research_router_agentic_settings_v1';
const MCP_PROTOCOL_VERSION = '2025-03-26';

export const PROVIDER_DEFAULTS: Record<
  Exclude<ModelProvider, 'mcp'>,
  {
    label: string;
    baseUrl: string;
    defaultModel: string;
    suggestedModels: { id: string; label: string }[];
    keyPlaceholder: string;
    docsUrl: string;
  }
> = {
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemini-2.5-flash',
    suggestedModels: [
      { id: 'google/gemini-2.5-flash', label: 'Google Gemini 2.5 Flash' },
      { id: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o Mini' },
      { id: 'anthropic/claude-3.5-haiku', label: 'Anthropic Claude 3.5 Haiku' },
      { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (Free)' },
    ],
    keyPlaceholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
  },
  otari: {
    label: 'Otari',
    baseUrl: 'https://api.otari.ai/api/v1',
    defaultModel: 'alibaba/qwen3.8-flash',
    suggestedModels: [
      { id: 'alibaba/qwen3.8-flash', label: 'Qwen 3.8 Flash (Recommended on Otari)' },
      { id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini (via Otari)' },
      { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash (via Otari)' },
    ],
    keyPlaceholder: 'otk_...',
    docsUrl: 'https://otari.ai',
  },
  perplexity: {
    label: 'Perplexity Orchestrator',
    baseUrl: 'https://api.perplexity.ai/orchestrator/v1',
    defaultModel: 'google/gemini-3.5-flash',
    suggestedModels: [
      { id: 'google/gemini-3.5-flash', label: 'Google Gemini 3.5 Flash (Orchestrator)' },
      { id: 'anthropic/claude-sonnet-5', label: 'Claude Sonnet 5 (Orchestrator)' },
      { id: 'openai/gpt-5.6-terra', label: 'OpenAI GPT-5.6 Terra (Orchestrator)' },
      { id: 'perplexity/auto', label: 'Perplexity Auto Router' },
    ],
    keyPlaceholder: 'pplx-...',
    docsUrl: 'https://console.perplexity.ai',
  },
};

function resolveEffectiveBaseUrl(settings: ModelSettings): string {
  const key = settings.apiKey.trim();
  const raw = settings.baseUrl.trim().replace(/\/+$/, '');
  if (settings.provider === 'otari') {
    const isEu = key.startsWith('otk_v1_eu_');
    let url = raw || (isEu ? 'https://eu.api.otari.ai/api/v1' : 'https://api.otari.ai/api/v1');
    if (url.endsWith('/v1') && !url.endsWith('/api/v1')) {
      url = `${url.slice(0, -3)}/api/v1`;
    }
    if (isEu && url.includes('api.otari.ai') && !url.includes('eu.api.otari.ai')) {
      return 'https://eu.api.otari.ai/api/v1';
    }
    return url;
  }
  if (settings.provider === 'perplexity') {
    return raw || 'https://api.perplexity.ai/orchestrator/v1';
  }
  return raw || PROVIDER_DEFAULTS[settings.provider === 'mcp' ? 'openrouter' : settings.provider].baseUrl;
}

export function getLocalMcpEndpoint(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/mcp`;
  }
  return '/mcp';
}

export function loadModelSettings(): ModelSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ModelSettings>;
      const provider: ModelProvider =
        parsed.provider === 'otari'
          ? 'otari'
          : parsed.provider === 'perplexity'
            ? 'perplexity'
            : parsed.provider === 'mcp'
              ? 'mcp'
              : 'openrouter';
      const fallbackProv = provider === 'mcp' ? 'openrouter' : provider;
      return {
        provider,
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
        model:
          typeof parsed.model === 'string' && parsed.model.trim()
            ? parsed.model.trim()
            : PROVIDER_DEFAULTS[fallbackProv].defaultModel,
        baseUrl:
          typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
            ? parsed.baseUrl.trim().replace(/\/+$/, '')
            : PROVIDER_DEFAULTS[fallbackProv].baseUrl,
        mcpUrl: typeof parsed.mcpUrl === 'string' ? parsed.mcpUrl.trim() : '',
        mcpToolName:
          typeof parsed.mcpToolName === 'string' && parsed.mcpToolName.trim()
            ? parsed.mcpToolName.trim()
            : 'route_learning_concepts',
        mcpAuthToken: typeof parsed.mcpAuthToken === 'string' ? parsed.mcpAuthToken.trim() : '',
      };
    }
  } catch {
    // Ignore malformed local storage
  }
  return {
    provider: 'otari',
    apiKey: '',
    model: PROVIDER_DEFAULTS.otari.defaultModel,
    baseUrl: PROVIDER_DEFAULTS.otari.baseUrl,
    mcpUrl: '',
    mcpToolName: 'route_learning_concepts',
    mcpAuthToken: '',
  };
}

export function saveModelSettings(settings: ModelSettings): void {
  const provider: ModelProvider =
    settings.provider === 'otari'
      ? 'otari'
      : settings.provider === 'perplexity'
        ? 'perplexity'
        : settings.provider === 'mcp'
          ? 'mcp'
          : 'openrouter';
  const fallbackProv = provider === 'mcp' ? 'openrouter' : provider;
  const sanitized: ModelSettings = {
    provider,
    apiKey: settings.apiKey.trim(),
    model: settings.model.trim() || PROVIDER_DEFAULTS[fallbackProv].defaultModel,
    baseUrl:
      settings.baseUrl.trim().replace(/\/+$/, '') || PROVIDER_DEFAULTS[fallbackProv].baseUrl,
    mcpUrl: settings.mcpUrl.trim(),
    mcpToolName: settings.mcpToolName.trim() || 'route_learning_concepts',
    mcpAuthToken: settings.mcpAuthToken.trim(),
  };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitized));
}

export function clearStoredCredentials(current: ModelSettings): ModelSettings {
  const next: ModelSettings = {
    ...current,
    apiKey: '',
    mcpUrl: '',
    mcpAuthToken: '',
  };
  saveModelSettings(next);
  return next;
}

export function isCustomAgentConfigured(settings: ModelSettings): boolean {
  if (settings.provider === 'mcp') {
    return Boolean(settings.mcpUrl.trim());
  }
  return Boolean(settings.apiKey.trim());
}

export function getActiveProviderDisplayLabel(settings: ModelSettings): string {
  if (settings.provider === 'mcp' && settings.mcpUrl.trim()) {
    return 'MCP Connected';
  }
  if (settings.provider !== 'mcp' && settings.apiKey.trim()) {
    return PROVIDER_DEFAULTS[settings.provider].label;
  }
  return 'Learning Agent (MCP)';
}

interface RawAgentConcept {
  title?: string;
  tag?: string;
  searchQuery?: string;
  channels?: ResearchChannel[];
}

interface RawAgentResponse {
  domain?: AcademicDomain;
  conceptA?: RawAgentConcept;
  conceptB?: RawAgentConcept;
}

function buildSilentReasoningPrompt(ageProfile: AgeProfile, language = 'en'): string {
  const isHe = language === 'he';
  const langLabel = isHe ? 'Hebrew (עברית)' : language === 'en' ? 'English' : language;

  const ageGuidance =
    ageProfile === 'elementary'
      ? isHe
        ? [
            'TARGET AGE: Elementary school (יסודי א׳–ד׳, ages 6–10).',
            '- Channel 1 (read): Kid-safe Hebrew sites (davidson.weizmann.ac.il, eureka.org.il, galim.org.il, ofek.cet.ac.il) — NEVER adult Wikipedia.',
            '- Channel 2 (video): Kid-friendly educational YouTube query + לילדים / כאן חינוכית / מכון דוידסון (-מערכון -חדשות -פוליטיקה).',
            '- Channel 3 (practice): title="משחק (התנסות)".',
          ].join('\n')
        : [
            'TARGET AGE: Elementary school (Grades 1–4, ages 6–10).',
            '- Channel 1 (read): Kid-safe educational sites (Britannica Kids, NASA Climate Kids, NatGeo Kids, Khan Academy) — NEVER adult Wikipedia.',
            '- Channel 2 (video): Kid-friendly YouTube query ("SciShow Kids" / "Crash Course Kids" / "for kids", -prank -comedy -news).',
            '- Channel 3 (practice): title="Game (Interactive Discovery)".',
          ].join('\n')
      : ageProfile === 'teen'
        ? isHe
          ? [
              'TARGET AGE: Middle / High school (חטיבה / תיכון, ages 12–18).',
              '- Channel 1 (read): School-level Hebrew sources (he.khanacademy.org, davidson.weizmann.ac.il, campus.gov.il, he.wikipedia.org).',
              '- Channel 2 (video): Educational Hebrew lesson anchored to the discipline.',
              '- Channel 3 (practice): title="סימולציה (התנסות)" targeting PhET, GeoGebra, or Desmos.',
            ].join('\n')
          : [
              'TARGET AGE: Middle / High school (ages 12–18).',
              '- Channel 1 (read): School-level sources (khanacademy.org, britannica.com, en.wikipedia.org).',
              '- Channel 2 (video): Educational YouTube lesson (TED-Ed, CrashCourse, Veritasium, Khan Academy).',
              '- Channel 3 (practice): title="Simulation (Interactive Lab)" targeting PhET, GeoGebra, or Desmos.',
            ].join('\n')
        : isHe
          ? [
              'TARGET AGE: University student / Adult (סטודנט / מבוגר).',
              '- Channel 1 (read): Deep reference reading.',
              '- Channel 2 (video): Academic lectures on YouTube.',
              '- Channel 3 (practice): title="מחקר אקדמי" targeting Google Scholar.',
            ].join('\n')
          : [
              'TARGET AGE: University student / Adult.',
              '- Channel 1 (read): Deep reference reading (Wikipedia, Britannica, MIT OCW).',
              '- Channel 2 (video): University lectures on YouTube.',
              '- Channel 3 (practice): title="Academic Research" targeting Google Scholar.',
            ].join('\n');

  return [
    'You are the Learning Router — an Open Agentic Web curiosity-learning agent.',
    'Your sole mission is to help the user LEARN HOW TO LEARN through genuine curiosity by blocking AI answer-offloading.',
    '',
    'CORE SILENT-REASONING PROTOCOL (STRICT & NON-NEGOTIABLE):',
    '1. SILENT THINKING PHASE (internal only): Understand the curiosity behind the input and identify the real scientific, mathematical, historical, or conceptual principles (thought materials) required to think about it.',
    '2. DISCARD THE DIRECT ANSWER COMPLETELY: Completely ignore and throw away the final answer or conclusion.',
    '3. NEVER COPY RAW WORDS FROM THE INPUT: Do NOT chop surface words or character names out of the user sentence. Output genuine underlying CONCEPTS from your internal thought materials that spark curiosity.',
    '4. ZERO SOCRATIC EFFORT: Never ask guiding questions, never include question marks (?), never give hints, never lecture, never echo the opening question, and never keep history.',
    `5. OUTPUT LANGUAGE: Write all concept titles, tags, channel titles, and descriptions in ${langLabel}.`,
    '6. Output EXCLUSIVELY this valid JSON object (no markdown fences, no prose):',
    '{',
    '  "domain": "math | physics | biology | earth_space | history_geo | cs_tech | general",',
    '  "conceptA": {',
    '    "title": "2-5 word standalone concept from thought materials",',
    '    "tag": "2-4 word neutral domain label",',
    '    "searchQuery": "clean domain-anchored search phrase",',
    '    "channels": [',
    '      { "type": "read", "title": "<age-adapted read title>", "url": "https://...", "desc": "3-6 neutral keywords" },',
    '      { "type": "video", "title": "<age-adapted video title>", "url": "https://www.youtube.com/results?search_query=...", "desc": "3-6 neutral keywords" },',
    '      { "type": "practice", "title": "<age-adapted practice title>", "url": "https://...", "desc": "3-6 neutral keywords" }',
    '    ]',
    '  },',
    '  "conceptB": {',
    '    "title": "2-5 word orthogonal standalone concept from thought materials",',
    '    "tag": "2-4 word neutral domain label",',
    '    "searchQuery": "clean domain-anchored search phrase",',
    '    "channels": [ ...exact 3 channels: read, video, practice... ]',
    '  }',
    '}',
    '',
    ageGuidance,
    'Every URL must be a real, valid https:// URL anchored to the academic subject.',
  ].join('\n');
}

function extractJsonObject(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Agent returned non-JSON output.');
  }
}

function stripSocraticPunctuation(text: string): string {
  return text.replace(/[?؟]+/g, '').trim();
}

const VALID_DOMAINS: AcademicDomain[] = [
  'math',
  'physics',
  'biology',
  'earth_space',
  'history_geo',
  'cs_tech',
  'general',
];

export function sanitizeBoardPayload(
  raw: ResearchBoardPayload | RawAgentResponse,
  ageProfile: AgeProfile,
  language = 'en'
): ResearchBoardPayload {
  const rawAgent = raw as RawAgentResponse;
  const declaredDomain = VALID_DOMAINS.includes(rawAgent.domain as AcademicDomain)
    ? (rawAgent.domain as AcademicDomain)
    : null;

  const detectedDomain: AcademicDomain =
    declaredDomain ||
    detectAcademicDomain(
      `${rawAgent.conceptA?.title || ''} ${rawAgent.conceptA?.searchQuery || ''} ${rawAgent.conceptB?.title || ''} ${rawAgent.conceptB?.searchQuery || ''}`
    );

  const isHe = language === 'he';

  const normalizeConcept = (
    c: RawAgentConcept | undefined,
    defaultTitle: string,
    defaultTag: string
  ) => {
    const title =
      stripSocraticPunctuation(String(c?.title || defaultTitle)).slice(0, 64) || defaultTitle;
    const tag = stripSocraticPunctuation(String(c?.tag || defaultTag)).slice(0, 64) || defaultTag;
    const searchSeed = stripSocraticPunctuation(String(c?.searchQuery || title)) || title;
    const rawChannels = Array.isArray(c?.channels) ? c.channels : [];

    const readRaw = rawChannels.find((ch) => ch?.type === 'read') || rawChannels[0];
    const videoRaw = rawChannels.find((ch) => ch?.type === 'video') || rawChannels[1];
    const practiceRaw = rawChannels.find((ch) => ch?.type === 'practice') || rawChannels[2];

    const readFallback = buildCuratedReadChannel(searchSeed, ageProfile, detectedDomain, language);
    const videoFallback = buildCuratedVideoChannel(searchSeed, ageProfile, detectedDomain, language);
    const practiceFallback = buildCuratedPracticeChannel(
      searchSeed,
      ageProfile,
      detectedDomain,
      language
    );

    const channels: [ResearchChannel, ResearchChannel, ResearchChannel] = [
      {
        type: 'read',
        title: stripSocraticPunctuation(String(readRaw?.title || readFallback.title)).slice(0, 72),
        url: enforceAgeSafeUrl(readRaw?.url, 'read', searchSeed, ageProfile, detectedDomain, language),
        desc: stripSocraticPunctuation(String(readRaw?.desc || readFallback.desc)).slice(0, 110),
      },
      {
        type: 'video',
        title: stripSocraticPunctuation(String(videoRaw?.title || videoFallback.title)).slice(
          0,
          72
        ),
        url: enforceAgeSafeUrl(
          videoRaw?.url,
          'video',
          searchSeed,
          ageProfile,
          detectedDomain,
          language
        ),
        desc: stripSocraticPunctuation(String(videoRaw?.desc || videoFallback.desc)).slice(0, 110),
      },
      {
        type: 'practice',
        title: stripSocraticPunctuation(String(practiceRaw?.title || practiceFallback.title)).slice(
          0,
          72
        ),
        url: enforceAgeSafeUrl(
          practiceRaw?.url,
          'practice',
          searchSeed,
          ageProfile,
          detectedDomain,
          language
        ),
        desc: stripSocraticPunctuation(String(practiceRaw?.desc || practiceFallback.desc)).slice(
          0,
          110
        ),
      },
    ];

    return { title, tag, channels };
  };

  return {
    conceptA: normalizeConcept(
      rawAgent.conceptA,
      isHe ? 'מושג א׳' : 'Concept A',
      isHe ? 'מרכיב מרכזי ללמידה' : 'Core Principle'
    ),
    conceptB: normalizeConcept(
      rawAgent.conceptB,
      isHe ? 'מושג ב׳' : 'Concept B',
      isHe ? 'מרכיב מערכתי ללמידה' : 'Systemic Principle'
    ),
  };
}

function validateSafeMcpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Please enter a valid MCP server URL.');
  }
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid MCP server URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('MCP URL must start with https:// or http://.');
  }
  return parsed.toString();
}

async function sendMcpRpc(
  mcpUrl: string,
  method: string,
  params: Record<string, unknown>,
  authToken?: string
): Promise<Record<string, unknown>> {
  const endpoint = validateSafeMcpUrl(mcpUrl);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
  };
  if (authToken && authToken.trim()) {
    headers.Authorization = `Bearer ${authToken.trim()}`;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method,
      params,
    }),
  });

  if (!response.ok) {
    throw new Error(`MCP server returned HTTP ${response.status}.`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream')) {
    const rawSse = await response.text();
    const dataLine = rawSse
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.startsWith('data:'));
    if (!dataLine) {
      throw new Error('Empty SSE response from MCP server.');
    }
    const parsed = JSON.parse(dataLine.replace(/^data:\s*/, '')) as {
      result?: Record<string, unknown>;
      error?: { message?: string };
    };
    if (parsed.error) {
      throw new Error(parsed.error.message || 'MCP protocol error.');
    }
    return parsed.result || {};
  }

  const json = (await response.json()) as {
    result?: Record<string, unknown>;
    error?: { message?: string };
  };
  if (json.error) {
    throw new Error(json.error.message || 'MCP protocol error.');
  }
  return json.result || {};
}

export async function discoverMcpTools(
  mcpUrl: string,
  authToken?: string,
  uiLocale: UiLocale = 'en'
): Promise<{ ok: boolean; serverName?: string; tools: McpToolInfo[]; message: string }> {
  try {
    const initResult = await sendMcpRpc(
      mcpUrl,
      'initialize',
      {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: 'learning-router-web', version: '2.0.0' },
      },
      authToken
    );

    const serverInfo = initResult.serverInfo as { name?: string; version?: string } | undefined;
    const toolsResult = await sendMcpRpc(mcpUrl, 'tools/list', {}, authToken);
    const rawTools = Array.isArray(toolsResult.tools) ? toolsResult.tools : [];
    const tools: McpToolInfo[] = rawTools
      .filter((t): t is McpToolInfo => Boolean(t && typeof (t as McpToolInfo).name === 'string'))
      .map((t) => ({ name: t.name, description: t.description }));

    const label = serverInfo?.name || 'MCP Server';
    return {
      ok: true,
      serverName: serverInfo?.name,
      tools,
      message:
        uiLocale === 'he'
          ? `חיבור MCP תקין אל ${label} (${tools.length} כלים זמינים).`
          : `Connected to ${label} via MCP (${tools.length} tools available).`,
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unable to reach MCP server.';
    return {
      ok: false,
      tools: [],
      message: uiLocale === 'he' ? `שגיאה בחיבור MCP: ${detail}` : `MCP connection error: ${detail}`,
    };
  }
}

export async function routeViaMcpServer(
  input: string,
  ageProfile: AgeProfile,
  settings: ModelSettings,
  language = 'en'
): Promise<ResearchBoardPayload> {
  const toolName = settings.mcpToolName.trim() || 'route_learning_concepts';
  const result = await sendMcpRpc(
    settings.mcpUrl,
    'tools/call',
    {
      name: toolName,
      arguments: {
        input,
        ageProfile,
        language,
      },
    },
    settings.mcpAuthToken
  );

  if (result.isError) {
    const contentArr = Array.isArray(result.content) ? result.content : [];
    const firstText = (contentArr[0] as { text?: string } | undefined)?.text;
    throw new Error(firstText || 'MCP tool returned an error.');
  }

  let parsed: RawAgentResponse | null = null;
  if (result.structuredContent && typeof result.structuredContent === 'object') {
    parsed = result.structuredContent as RawAgentResponse;
  } else if (Array.isArray(result.content)) {
    const textBlock = result.content.find(
      (c): c is { type: string; text: string } =>
        Boolean(
          c &&
            (c as { type?: string }).type === 'text' &&
            typeof (c as { text?: string }).text === 'string'
        )
    );
    if (textBlock) {
      parsed = extractJsonObject(textBlock.text) as RawAgentResponse;
    }
  }

  if (!parsed?.conceptA || !parsed?.conceptB) {
    throw new Error('MCP tool response missed conceptA and conceptB.');
  }

  return sanitizeBoardPayload(parsed, ageProfile, language);
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
  name?: string;
}

interface PublishedNetworkAgent {
  name: string;
  instructions?: string;
}

let cachedPublishedAgents: Record<string, string> | null = null;

async function loadPublishedAgentInstructions(): Promise<Record<string, string>> {
  if (cachedPublishedAgents) return cachedPublishedAgents;
  try {
    const res = await fetch('/research_router_multiagent.network.json');
    if (res.ok) {
      const json = (await res.json()) as { tools?: PublishedNetworkAgent[] };
      const map: Record<string, string> = {};
      for (const t of json.tools || []) {
        if (t?.name && typeof t.instructions === 'string' && t.instructions.trim()) {
          map[t.name] = t.instructions;
        }
      }
      if (Object.keys(map).length > 0) {
        cachedPublishedAgents = map;
        return map;
      }
    }
  } catch {
    // Fall back to embedded instructions below
  }
  return {};
}

function buildWebsiteOpenAITools(): Array<{
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
}> {
  const siteActions = typeof window !== 'undefined' ? window.SiteActions : undefined;
  const exposed = ['website_get_board_state', 'website_render_research_board', 'website_set_age_profile'];
  if (siteActions) {
    const listed = siteActions.listActions().filter((a) => exposed.includes(a.name));
    if (listed.length > 0) {
      return listed.map((a) => ({
        type: 'function',
        function: {
          name: a.name,
          description: a.description,
          parameters: a.inputSchema,
        },
      }));
    }
  }
  return [
    {
      type: 'function',
      function: {
        name: 'website_get_board_state',
        description: 'Read the current Research Router board state (age profile, inquiry mode, and 2 concept cubes).',
        parameters: { type: 'object', properties: {}, additionalProperties: false },
      },
    },
    {
      type: 'function',
      function: {
        name: 'website_render_research_board',
        description: 'Render 2 symmetric central concepts (A and B) and 3 external learning channels per concept.',
        parameters: {
          type: 'object',
          required: ['conceptA', 'conceptB'],
          properties: {
            conceptA: { type: 'object' },
            conceptB: { type: 'object' },
          },
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'website_set_age_profile',
        description: 'Switch learner age profile (elementary, teen, or adult).',
        parameters: {
          type: 'object',
          required: ['ageProfile'],
          properties: { ageProfile: { type: 'string', enum: ['elementary', 'teen', 'adult'] } },
        },
      },
    },
  ];
}

async function callVisitorChatTurnRaw(
  endpoint: string,
  headers: Record<string, string>,
  model: string,
  messages: ChatMessage[],
  tools?: ReturnType<typeof buildWebsiteOpenAITools>,
  temperature = 0.25
): Promise<{
  content: string;
  toolCalls: NonNullable<ChatMessage['tool_calls']>;
}> {
  const body: Record<string, unknown> = {
    model,
    temperature,
    max_tokens: 4096,
    messages,
  };
  if (tools && tools.length > 0) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // keep status code
    }
    throw new Error(detail);
  }

  const data = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: NonNullable<ChatMessage['tool_calls']>;
      };
    }>;
  };
  const msg = data?.choices?.[0]?.message;
  const content = typeof msg?.content === 'string' ? msg.content : '';
  const toolCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
  if (!content && toolCalls.length === 0) {
    throw new Error('Empty response from model provider.');
  }
  return { content, toolCalls };
}

async function callVisitorChatTurn(
  endpoint: string,
  headers: Record<string, string>,
  model: string,
  systemPrompt: string,
  userContent: string,
  temperature = 0.25
): Promise<string> {
  const res = await callVisitorChatTurnRaw(
    endpoint,
    headers,
    model,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
    undefined,
    temperature
  );
  return res.content;
}

export async function routeViaVisitorModel(
  input: string,
  ageProfile: AgeProfile,
  settings: ModelSettings,
  language = 'en'
): Promise<ResearchBoardPayload> {
  if (settings.provider === 'mcp') {
    return routeViaMcpServer(input, ageProfile, settings, language);
  }
  if (!settings.apiKey.trim()) {
    throw new Error('NO_API_KEY');
  }

  const resolvedBase = resolveEffectiveBaseUrl(settings);
  const endpoint = `${resolvedBase}/chat/completions`;
  const model = settings.model || PROVIDER_DEFAULTS[settings.provider].defaultModel;
  const langLabel = language === 'he' ? 'Hebrew (עברית)' : language === 'en' ? 'English' : language;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${settings.apiKey.trim()}`,
  };

  if (settings.provider === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'Learning Router (Open Agentic Web)';
  }

  const published = await loadPublishedAgentInstructions();
  const websiteTools = buildWebsiteOpenAITools();

  // Capture current board titles so we NEVER silently re-render the exact same old cubes
  let previousTitles: string[] = [];
  if (typeof window !== 'undefined' && window.SiteActions?.getAction('website_get_board_state')) {
    try {
      const st = (await window.SiteActions.execute('website_get_board_state', {})) as {
        previousConceptTitlesToReplace?: string[];
      };
      if (Array.isArray(st?.previousConceptTitlesToReplace)) {
        previousTitles = st.previousConceptTitlesToReplace
          .map((t) => String(t || '').trim().toLowerCase())
          .filter(Boolean);
      }
    } catch {
      // Ignore state read errors
    }
  }

  const isStaleBoard = (candidate: ResearchBoardPayload): boolean => {
    if (previousTitles.length < 2) return false;
    const nextA = candidate.conceptA.title.trim().toLowerCase();
    const nextB = candidate.conceptB.title.trim().toLowerCase();
    return previousTitles.includes(nextA) && previousTitles.includes(nextB);
  };

  // Stage 0: Front Agent (`research_router_orchestrator`) with grounded website_* tools
  const frontSystemPrompt =
    published.research_router_orchestrator ||
    'You are the front orchestrator of Learning Router. Call website_get_board_state to read active ageProfile, then prepare 2 brand-new orthogonal concepts (NEVER repeating previousConceptTitlesToReplace) and call website_render_research_board.';

  const orchestratorMessages: ChatMessage[] = [
    { role: 'system', content: frontSystemPrompt },
    {
      role: 'user',
      content: `New learner question (${ageProfile}, ${langLabel}): "${input}". Generate 2 BRAND-NEW orthogonal concepts (do NOT repeat: ${previousTitles.join(', ') || 'none'}).`,
    },
  ];

  let renderedFromTool: ResearchBoardPayload | null = null;
  for (let step = 0; step < 3; step++) {
    const turn = await callVisitorChatTurnRaw(
      endpoint,
      headers,
      model,
      orchestratorMessages,
      websiteTools
    );
    if (turn.toolCalls.length === 0) {
      try {
        const directParsed = extractJsonObject(turn.content) as RawAgentResponse;
        if (directParsed?.conceptA && directParsed?.conceptB) {
          const sanitized = sanitizeBoardPayload(directParsed, ageProfile, language);
          if (!isStaleBoard(sanitized)) {
            return sanitized;
          }
        }
      } catch {
        // Proceed to explicit 3-stage internal agent pipeline below
      }
      break;
    }

    orchestratorMessages.push({
      role: 'assistant',
      content: turn.content || null,
      tool_calls: turn.toolCalls,
    });

    for (const tc of turn.toolCalls) {
      let parsedArgs: Record<string, unknown> = {};
      try {
        parsedArgs = tc.function.arguments ? (JSON.parse(tc.function.arguments) as Record<string, unknown>) : {};
      } catch {
        parsedArgs = {};
      }

      let toolResult: unknown = { ok: true };
      if (tc.function.name === 'website_render_research_board' && parsedArgs.conceptA && parsedArgs.conceptB) {
        const candidate = sanitizeBoardPayload(parsedArgs as RawAgentResponse, ageProfile, language);
        if (!isStaleBoard(candidate)) {
          renderedFromTool = candidate;
          toolResult = { ok: true, rendered: true, conceptA: candidate.conceptA.title, conceptB: candidate.conceptB.title };
        } else {
          toolResult = {
            ok: false,
            error: 'Repeated previous concepts. Generate 2 BRAND-NEW orthogonal concepts derived from the learner question.',
          };
        }
      } else if (window.SiteActions && window.SiteActions.getAction(tc.function.name)) {
        try {
          toolResult = await window.SiteActions.execute(tc.function.name, parsedArgs);
        } catch (err) {
          toolResult = { ok: false, error: err instanceof Error ? err.message : 'Tool error' };
        }
      }

      orchestratorMessages.push({
        role: 'tool',
        tool_call_id: tc.id,
        name: tc.function.name,
        content: JSON.stringify(toolResult),
      });
    }

    if (renderedFromTool) {
      try {
        await callVisitorChatTurnRaw(endpoint, headers, model, orchestratorMessages, websiteTools);
      } catch {
        // Already have a valid sanitized board
      }
      return renderedFromTool;
    }
  }

  // Stage 1: SolverAgent (internal only — completely discarded before output)
  const solverPrompt =
    published.solver_internal_agent ||
    'You are SolverAgent (INTERNAL ONLY — NEVER SHOWN TO THE USER). Analyze the learner input privately and return strict JSON only: {"direct_answer_summary":"...","spoiled_terms":["..."],"competing_angles":["..."],"underlying_principles":["..."]}.';
  const solverRaw = await callVisitorChatTurn(
    endpoint,
    headers,
    model,
    solverPrompt,
    `Learner input (${ageProfile}, ${langLabel}): "${input}".`
  );
  const solverData = extractJsonObject(solverRaw) as {
    direct_answer_summary?: string;
    spoiled_terms?: string[];
    competing_angles?: string[];
    underlying_principles?: string[];
  };
  const spoiledTerms = Array.isArray(solverData.spoiled_terms)
    ? solverData.spoiled_terms.map((t) => String(t).trim().toLowerCase()).filter((t) => t.length >= 4)
    : [];

  // Stage 2: DecomposerAgent (Socratic Stripper — destroys direct answer, emits 6-8 neutral concepts)
  const decomposerPrompt =
    published.decomposer_stripper_agent ||
    `You are DecomposerAgent (Socratic Stripper). DISCARD direct_answer_summary completely. Never use question marks (? or ؟), hints, or lecturing. Extract 6-8 standalone neutral foundational concepts in ${langLabel} (2-5 words each) covering distinct causal axes or competing hypotheses for ageProfile=${ageProfile}. Return strict JSON only: {"domain":"math|physics|biology|earth_space|history_geo|cs_tech|general","candidates":[{"title":"...","tag":"...","searchQuery":"..."}]}.`;
  const decomposerRaw = await callVisitorChatTurn(
    endpoint,
    headers,
    model,
    decomposerPrompt,
    JSON.stringify({ original_input: input, ageProfile, language: langLabel, solver_internal_analysis: solverData })
  );
  const decomposerData = extractJsonObject(decomposerRaw);

  // Stage 3 & 4: SelectorAgent + Anti-Leak Guard (bounded 1 retry if any leak/question mark is caught)
  let parsed: RawAgentResponse = {};
  let feedback: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const selectorPrompt = `${published.selector_guard_agent || ''}\n\n${buildSilentReasoningPrompt(ageProfile, language)}`.trim();
    const selectorInput = JSON.stringify({
      candidates_pool: decomposerData,
      avoid_spoiled_terms: spoiledTerms,
      do_not_repeat_previous_concepts: previousTitles,
      ...(feedback.length > 0 ? { fix_these_violations: feedback, previous_attempt: parsed } : {}),
    });

    const selectorRaw = await callVisitorChatTurn(endpoint, headers, model, selectorPrompt, selectorInput);
    parsed = extractJsonObject(selectorRaw) as RawAgentResponse;

    const titleA = String(parsed.conceptA?.title || '').trim();
    const titleB = String(parsed.conceptB?.title || '').trim();
    const violations: string[] = [];
    if (!titleA || !titleB) violations.push('Missing conceptA or conceptB.');
    if (titleA && titleB && titleA.toLowerCase() === titleB.toLowerCase()) {
      violations.push('conceptA and conceptB must be distinct orthogonal concepts.');
    }
    if (/[?؟]/.test(titleA) || /[?؟]/.test(titleB)) {
      violations.push('Remove all Socratic question marks.');
    }
    const combined = `${titleA} ${titleB}`.toLowerCase();
    for (const term of spoiledTerms) {
      if (combined.includes(term)) {
        violations.push(`Do not leak spoiled term: ${term}`);
      }
    }
    if (violations.length === 0) break;
    feedback = violations;
  }

  if (!parsed?.conceptA || !parsed?.conceptB) {
    throw new Error('Model response missed conceptA or conceptB.');
  }

  return sanitizeBoardPayload(parsed, ageProfile, language);
}

export async function routeViaServerAgent(
  input: string,
  ageProfile: AgeProfile,
  language = 'en'
): Promise<ResearchBoardPayload> {
  const response = await fetch('/api/route-learning', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, ageProfile, language }),
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('REQUIRES_AGENT_CONFIG');
  }

  const data = (await response.json()) as RawAgentResponse & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    if (data.code === 'NO_SERVER_KEY' || response.status === 404 || response.status === 503) {
      throw new Error('REQUIRES_AGENT_CONFIG');
    }
    throw new Error(data.error || `Server error (${response.status})`);
  }

  if (!data?.conceptA || !data?.conceptB) {
    throw new Error('Agent response missed conceptA or conceptB.');
  }

  return sanitizeBoardPayload(data, ageProfile, language);
}

export async function runLearningAgent(
  input: string,
  ageProfile: AgeProfile,
  settings: ModelSettings,
  language = 'en'
): Promise<{ payload: ResearchBoardPayload; source: 'ai-router' | 'mcp-agent' }> {
  if (settings.provider === 'mcp' && settings.mcpUrl.trim()) {
    const payload = await routeViaMcpServer(input, ageProfile, settings, language);
    return { payload, source: 'mcp-agent' };
  }

  if (settings.provider !== 'mcp' && settings.apiKey.trim()) {
    const payload = await routeViaVisitorModel(input, ageProfile, settings, language);
    return { payload, source: 'ai-router' };
  }

  const payload = await routeViaServerAgent(input, ageProfile, language);
  return { payload, source: 'ai-router' };
}

export async function testVisitorModelConnection(
  settings: ModelSettings,
  uiLocale: UiLocale = 'en'
): Promise<{ ok: boolean; message: string; tools?: McpToolInfo[] }> {
  if (settings.provider === 'mcp') {
    const res = await discoverMcpTools(settings.mcpUrl, settings.mcpAuthToken, uiLocale);
    return { ok: res.ok, message: res.message, tools: res.tools };
  }

  if (!settings.apiKey.trim()) {
    return {
      ok: false,
      message:
        uiLocale === 'he' ? 'נא להזין מפתח API לפני הבדיקה.' : 'Please enter an API key before testing.',
    };
  }

  const resolvedBase = resolveEffectiveBaseUrl(settings);
  const endpoint = `${resolvedBase}/models`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${settings.apiKey.trim()}`,
  };
  if (settings.provider === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'Learning Router (Open Agentic Web)';
  }

  try {
    const res = await fetch(endpoint, { method: 'GET', headers });
    if (res.ok) {
      return {
        ok: true,
        message:
          uiLocale === 'he'
            ? `חיבור תקין ל-${PROVIDER_DEFAULTS[settings.provider].label} (${settings.model}).`
            : `Connected to ${PROVIDER_DEFAULTS[settings.provider].label} (${settings.model}).`,
      };
    }
    return {
      ok: false,
      message:
        uiLocale === 'he'
          ? `הספק החזיר שגיאה (${res.status}). בדוק את המפתח או כתובת ה-API.`
          : `Provider returned HTTP ${res.status}. Check your API key or endpoint.`,
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unable to reach endpoint.';
    return {
      ok: false,
      message:
        uiLocale === 'he'
          ? `שגיאת רשת/CORS בחיבור לספק: ${detail}`
          : `Network/CORS error connecting to provider: ${detail}`,
    };
  }
}

function buildChannelsForConcept(
  conceptTitle: string,
  ageProfile: AgeProfile,
  domain: AcademicDomain,
  language: string
): [ResearchChannel, ResearchChannel, ResearchChannel] {
  const read = buildCuratedReadChannel(conceptTitle, ageProfile, domain, language);
  const video = buildCuratedVideoChannel(conceptTitle, ageProfile, domain, language);
  const practice = buildCuratedPracticeChannel(conceptTitle, ageProfile, domain, language);
  return [
    { type: 'read', title: read.title, url: read.url, desc: read.desc },
    { type: 'video', title: video.title, url: video.url, desc: video.desc },
    { type: 'practice', title: practice.title, url: practice.url, desc: practice.desc },
  ];
}

export function adaptBoardForAgeAndLocale(
  board: ActiveBoardState,
  ageProfile: AgeProfile,
  uiLocale: UiLocale,
  outputLanguage: string
): ActiveBoardState {
  if (board.presetIndex === 0) {
    const payload = buildStarterBoardPayload(ageProfile, uiLocale);
    const clean = sanitizeBoardPayload(payload, ageProfile, uiLocale);
    return {
      ...board,
      conceptA: clean.conceptA as ActiveBoardState['conceptA'],
      conceptB: clean.conceptB as ActiveBoardState['conceptB'],
    };
  }

  const domain = detectAcademicDomain(`${board.conceptA.title} ${board.conceptB.title}`);

  return {
    ...board,
    conceptA: {
      ...board.conceptA,
      channels: buildChannelsForConcept(board.conceptA.title, ageProfile, domain, outputLanguage),
    },
    conceptB: {
      ...board.conceptB,
      channels: buildChannelsForConcept(board.conceptB.title, ageProfile, domain, outputLanguage),
    },
  };
}
