/**
 * Research Router (מנוע ניתוב מחקרי) — Open Agentic Web Site Actions Bridge
 * Complies with cognizant-ai-labs/agentic-web specification.
 *
 * Exposes browser-native website_* actions and wires directly to
 * window.renderResearchBoard(payload) while strictly enforcing the
 * anti-offloading contract: exactly 2 concepts (A & B) with 3 external
 * research channels each (read, video, practice) and zero direct answers.
 */
(function (global) {
  'use strict';

  const CHANNEL_TYPES = ['read', 'video', 'practice'];
  const VALID_AGES = ['elementary', 'teen', 'adult'];

  let boardHandler = null;
  let stateReader = null;
  let ageSetter = null;
  let conceptSelector = null;
  let questionRouter = null;
  let queuedPayload = null;

  function sanitizeUrl(rawUrl, fallbackType, query) {
    if (typeof rawUrl === 'string') {
      const trimmed = rawUrl.trim();
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.toString();
        }
      } catch (_) {
        // Fall through to deterministic safe URL
      }
    }
    const q = encodeURIComponent(String(query || '').trim() || 'מדע');
    if (fallbackType === 'read') {
      return `https://he.wikipedia.org/w/index.php?search=${q}`;
    }
    if (fallbackType === 'video') {
      return `https://www.youtube.com/results?search_query=${q}`;
    }
    return `https://phet.colorado.edu/he/simulations/filter?sort=alpha&view=grid`;
  }

  function normalizeChannel(ch, index, conceptTitle) {
    const fallbackType = CHANNEL_TYPES[index] || 'practice';
    const type = CHANNEL_TYPES.includes(ch && ch.type) ? ch.type : fallbackType;
    const defaultTitles = {
      read: 'קריאה (ויקיפדיה / מאמר)',
      video: 'וידאו (יוטיוב / סרטון)',
      practice: 'התנסות (סימולציה / תרגול)',
    };
    return {
      type,
      title: String((ch && ch.title) || defaultTitles[type]).slice(0, 80),
      url: sanitizeUrl(ch && ch.url, type, conceptTitle),
      desc: String((ch && ch.desc) || `למידה עצמאית של ${conceptTitle}`).slice(0, 120),
    };
  }

  function normalizeConcept(raw, fallbackTitle, fallbackTag) {
    const title = String((raw && raw.title) || fallbackTitle).trim().slice(0, 64);
    const tag = String((raw && raw.tag) || fallbackTag).trim().slice(0, 64);
    const inputChannels = Array.isArray(raw && raw.channels) ? raw.channels : [];
    const channels = [0, 1, 2].map((i) => normalizeChannel(inputChannels[i], i, title));
    return { title, tag, channels };
  }

  /**
   * Anti-offloading & Stateless payload validator:
   * Accepts { conceptA: { title, channels: [{type, title, url, desc}] }, conceptB: { title, channels: [...] } }
   * Strips any original question, direct answer, Socratic hint, or session history fields.
   */
  function normalizeResearchPayload(payload) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('renderResearchBoard requires a payload object with conceptA and conceptB.');
    }
    if (!payload.conceptA || !payload.conceptB) {
      throw new Error('Anti-offloading contract violation: payload must include both conceptA and conceptB.');
    }

    return {
      conceptA: normalizeConcept(payload.conceptA, 'מושג א׳', 'מרכיב מרכזי ללמידה'),
      conceptB: normalizeConcept(payload.conceptB, 'מושג ב׳', 'מרכיב מקביל ללמידה'),
    };
  }

  /**
   * Public global entry point required by the Research Router specification.
   * Accepts { conceptA: { title, channels: [{type, title, url, desc}] }, conceptB: { title, channels: [...] } }
   */
  function renderResearchBoard(payload) {
    const normalized = normalizeResearchPayload(payload);
    if (typeof boardHandler === 'function') {
      boardHandler(normalized);
    } else {
      queuedPayload = normalized;
    }
    global.dispatchEvent(
      new CustomEvent('research-router:board-rendered', { detail: normalized })
    );
    return {
      ok: true,
      rendered: true,
      antiOffloadingVerified: true,
      statelessSession: true,
      conceptA: normalized.conceptA.title,
      conceptB: normalized.conceptB.title,
      channelCountPerConcept: 3,
    };
  }

  /**
   * Open Agentic Web site-actions registry (cognizant-ai-labs/agentic-web)
   */
  const actions = [
    {
      name: 'website_get_board_state',
      description: 'Read the current Research Router board state (active question, age profile, inquiry mode, and 2 concept cubes with 3 channels each).',
      effect: 'read',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      execute: async () => {
        if (typeof stateReader === 'function') {
          return stateReader();
        }
        return { ready: false };
      },
    },
    {
      name: 'website_render_research_board',
      description: 'Render 2 symmetric central concepts (A and B) and exactly 3 external research channel cards per concept (read, video, practice). Direct answers and chat text are strictly forbidden and stripped.',
      effect: 'write',
      inputSchema: {
        type: 'object',
        required: ['conceptA', 'conceptB'],
        properties: {
          question: { type: 'string', description: 'Short topic or inquiry question heading.' },
          conceptA: {
            type: 'object',
            required: ['title', 'channels'],
            properties: {
              title: { type: 'string' },
              tag: { type: 'string' },
              channels: {
                type: 'array',
                minItems: 3,
                maxItems: 3,
                items: {
                  type: 'object',
                  required: ['type', 'title', 'url', 'desc'],
                  properties: {
                    type: { type: 'string', enum: ['read', 'video', 'practice'] },
                    title: { type: 'string' },
                    url: { type: 'string' },
                    desc: { type: 'string' },
                  },
                },
              },
            },
          },
          conceptB: {
            type: 'object',
            required: ['title', 'channels'],
            properties: {
              title: { type: 'string' },
              tag: { type: 'string' },
              channels: {
                type: 'array',
                minItems: 3,
                maxItems: 3,
                items: {
                  type: 'object',
                  required: ['type', 'title', 'url', 'desc'],
                  properties: {
                    type: { type: 'string', enum: ['read', 'video', 'practice'] },
                    title: { type: 'string' },
                    url: { type: 'string' },
                    desc: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
      execute: async (args) => renderResearchBoard(args),
    },
    {
      name: 'website_set_age_profile',
      description: 'Switch the learner age profile (elementary, teen, or adult) to adapt the 3rd external channel (Game, Simulation, or Academic Research).',
      effect: 'write',
      inputSchema: {
        type: 'object',
        required: ['ageProfile'],
        properties: {
          ageProfile: { type: 'string', enum: VALID_AGES },
        },
      },
      execute: async (args) => {
        const age = args && VALID_AGES.includes(args.ageProfile) ? args.ageProfile : 'teen';
        if (typeof ageSetter === 'function') {
          ageSetter(age);
        }
        return { ok: true, ageProfile: age };
      },
    },
    {
      name: 'website_select_concept',
      description: 'Select Concept Cube A or B (checkmark button) to decompose that concept further into 2 new sub-concepts.',
      effect: 'write',
      inputSchema: {
        type: 'object',
        required: ['side'],
        properties: {
          side: { type: 'string', enum: ['A', 'B'] },
        },
      },
      execute: async (args) => {
        const side = args && args.side === 'B' ? 'B' : 'A';
        if (typeof conceptSelector === 'function') {
          await conceptSelector(side);
          return { ok: true, selected: side };
        }
        return { ok: false, error: 'Board not mounted yet.' };
      },
    },
    {
      name: 'website_route_question',
      description: 'Decompose a learner question or personal research conclusion into 2 concepts and 3 channels each without giving a direct answer.',
      effect: 'write',
      inputSchema: {
        type: 'object',
        required: ['query'],
        properties: {
          query: { type: 'string', description: 'Learner question or personal conclusion.' },
        },
      },
      execute: async (args) => {
        const query = String((args && args.query) || '').trim();
        if (!query) {
          return { ok: false, error: 'Query must be non-empty.' };
        }
        if (typeof questionRouter === 'function') {
          await questionRouter(query);
          return { ok: true, query };
        }
        return { ok: false, error: 'Router not mounted yet.' };
      },
    },
  ];

  const actionMap = Object.fromEntries(actions.map((a) => [a.name, a]));

  const SiteActions = {
    spec: 'cognizant-ai-labs/agentic-web',
    version: '0.1.0',
    listActions: () => actions.map(({ name, description, effect, inputSchema }) => ({
      name,
      description,
      effect,
      inputSchema,
    })),
    getAction: (name) => actionMap[name] || null,
    execute: async (name, args) => {
      const action = actionMap[name];
      if (!action) {
        throw new Error(`Unknown site action: ${name}`);
      }
      return action.execute(args || {});
    },
    bindAppBridge: (bridge) => {
      boardHandler = bridge.renderResearchBoard || null;
      stateReader = bridge.getState || null;
      ageSetter = bridge.setAgeProfile || null;
      conceptSelector = bridge.selectConcept || null;
      questionRouter = bridge.routeQuestion || null;
      if (queuedPayload && typeof boardHandler === 'function') {
        const pending = queuedPayload;
        queuedPayload = null;
        boardHandler(pending);
      }
    },
    unbindAppBridge: () => {
      boardHandler = null;
      stateReader = null;
      ageSetter = null;
      conceptSelector = null;
      questionRouter = null;
    },
  };

  global.renderResearchBoard = renderResearchBoard;
  global.SiteActions = SiteActions;
  global.__AGENTIC_WEB_SITE_ACTIONS__ = SiteActions;

  global.dispatchEvent(new CustomEvent('agentic-web:actions-ready', { detail: SiteActions }));
})(window);
