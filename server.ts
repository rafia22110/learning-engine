import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const MCP_PROTOCOL_VERSION = '2025-03-26';

type AgeProfile = 'elementary' | 'teen' | 'adult';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildSilentReasoningPrompt(ageProfile: AgeProfile, language = 'en'): string {
  const isHe = language === 'he';
  const langLabel = isHe
    ? 'Hebrew (עברית)'
    : language === 'en'
      ? 'English'
      : language;

  const ageSpec =
    ageProfile === 'elementary'
      ? isHe
        ? [
            'TARGET LEARNER AGE: Elementary school (יסודי א׳–ד׳, ages 6–10).',
            '- Choose concrete, vivid, curiosity-sparking concepts appropriate for elementary schoolers.',
            '- Channel 1 (read): Kid-safe Hebrew learning sources (מכון דוידסון לילדים, אאוריקה, גלים, אופק, אקדמיית קהאן) — NEVER adult Wikipedia.',
            '- Channel 2 (video): Kid-friendly educational YouTube query anchored to the subject + לילדים / כאן חינוכית / מכון דוידסון (with -מערכון -חדשות -פוליטיקה).',
            '- Channel 3 (practice): title MUST be "משחק (התנסות)" with a playful discovery/game query.',
          ].join('\n')
        : [
            'TARGET LEARNER AGE: Elementary school (Grades 1–4, ages 6–10).',
            '- Choose concrete, vivid, curiosity-sparking concepts appropriate for elementary learners (no university jargon).',
            '- Channel 1 (read): Kid-safe educational sources (Britannica Kids, NASA Climate Kids, NatGeo Kids, Khan Academy) — NEVER dense adult Wikipedia.',
            '- Channel 2 (video): Kid-friendly educational YouTube query anchored to the subject + "SciShow Kids" / "Crash Course Kids" / "for kids" (with -prank -comedy -news).',
            '- Channel 3 (practice): title MUST be "Game (Interactive Discovery)" with a playful discovery game.',
          ].join('\n')
      : ageProfile === 'teen'
        ? isHe
          ? [
              'TARGET LEARNER AGE: Middle / High school (חטיבה / תיכון, ages 12–18).',
              '- Choose engaging school-level scientific/mathematical/conceptual principles.',
              '- Channel 1 (read): School-level Hebrew reading (אקדמיית קהאן, מכון דוידסון, קמפוס IL, מטח, ויקיפדיה).',
              '- Channel 2 (video): Educational Hebrew video query (שיעור / הסבר / מכון דוידסון / אקדמיית קהאן) anchored to the exact discipline.',
              '- Channel 3 (practice): title MUST be "סימולציה (התנסות)" targeting PhET, GeoGebra, Desmos, or an interactive lab.',
            ].join('\n')
          : [
              'TARGET LEARNER AGE: Middle / High school (ages 12–18).',
              '- Choose rigorous yet engaging school-level scientific, mathematical, or conceptual principles.',
              '- Channel 1 (read): School-level reading (Khan Academy, Britannica, National Geographic, Wikipedia).',
              '- Channel 2 (video): Educational YouTube lesson anchored to the discipline (TED-Ed, CrashCourse, Veritasium, Khan Academy).',
              '- Channel 3 (practice): title MUST be "Simulation (Interactive Lab)" targeting PhET, GeoGebra, Desmos, or an interactive lab.',
            ].join('\n')
        : isHe
          ? [
              'TARGET LEARNER AGE: University student / Adult (סטודנט / מבוגר).',
              '- Choose deep foundational principles, models, or frameworks.',
              '- Channel 1 (read): Deep encyclopedic / academic reference reading.',
              '- Channel 2 (video): Academic lecture / deep-dive video query anchored to the exact discipline.',
              '- Channel 3 (practice): title MUST be "מחקר אקדמי" targeting Google Scholar research papers.',
            ].join('\n')
          : [
              'TARGET LEARNER AGE: University student / Adult.',
              '- Choose deep, intellectually stimulating foundational principles, models, or frameworks.',
              '- Channel 1 (read): Deep encyclopedic / academic reference reading (Wikipedia, Britannica, MIT OCW).',
              '- Channel 2 (video): Academic lecture / seminar video query anchored to the exact discipline.',
              '- Channel 3 (practice): title MUST be "Academic Research" targeting Google Scholar papers.',
            ].join('\n');

  return [
    'You are the Learning Router — an Open Agentic Web curiosity-learning agent.',
    'Your sole mission is to help the user LEARN HOW TO LEARN through genuine curiosity by blocking AI answer-offloading.',
    '',
    'CORE SILENT-REASONING PROTOCOL (STRICT & NON-NEGOTIABLE):',
    '1. SILENT THINKING PHASE (internal only): Understand the curiosity behind the user input and trace the real scientific, mathematical, historical, or structural principles required to think about it.',
    '2. DISCARD THE ANSWER COMPLETELY: Completely ignore and throw away the final answer or conclusion that an AI would normally give.',
    '3. DO NOT COPY RAW WORDS FROM THE INPUT: Never lazily echo random nouns, story character names, or surface phrasing from the input sentence. Extract genuine underlying CONCEPTS from your internal thought materials — real intellectual building blocks that genuinely spark curiosity.',
    '4. ZERO SOCRATIC EFFORT: Never ask guiding/Socratic questions, never include question marks (?), never give hints, never lecture, never echo the opening question, and never mention previous sessions.',
    '5. OUTPUT STRICTLY 2 ORTHOGONAL CONCEPTS (conceptA and conceptB), EACH WITH EXACTLY 3 EXTERNAL LEARNING CHANNELS (read, video, practice) — 6 curiosity paths total.',
    `6. OUTPUT LANGUAGE: Write all concept titles, tags, channel titles, and descriptions in ${langLabel}. Keep titles to 2–5 crisp words and descriptions to 3–7 neutral curiosity keywords with ZERO spoilers or answers.`,
    '7. Provide a short clean `searchQuery` for each concept anchored to its academic domain so external links stay strictly on-topic and age-appropriate.',
    '',
    ageSpec,
  ].join('\n');
}

const LEARNING_BOARD_SCHEMA = {
  type: 'object',
  required: ['domain', 'conceptA', 'conceptB'],
  properties: {
    domain: {
      type: 'string',
      enum: ['math', 'physics', 'biology', 'earth_space', 'history_geo', 'cs_tech', 'general'],
      description: 'Primary academic discipline of the extracted concepts.',
    },
    conceptA: {
      type: 'object',
      required: ['title', 'tag', 'searchQuery', 'channels'],
      properties: {
        title: { type: 'string', description: '2-5 word standalone concept extracted from internal reasoning materials.' },
        tag: { type: 'string', description: '2-4 word neutral category label.' },
        searchQuery: { type: 'string', description: 'Clean domain-anchored search phrase for this concept.' },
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
      required: ['title', 'tag', 'searchQuery', 'channels'],
      properties: {
        title: { type: 'string', description: '2-5 word orthogonal standalone concept extracted from internal reasoning materials.' },
        tag: { type: 'string', description: '2-4 word neutral category label.' },
        searchQuery: { type: 'string', description: 'Clean domain-anchored search phrase for this concept.' },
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
};

const MCP_TOOLS = [
  {
    name: 'route_learning_concepts',
    description:
      'Stateless Silent-Reasoning Curiosity Agent: silently discards the direct answer and emits strictly 2 standalone concepts with 3 age-adapted external learning channels each (6 curiosity paths total).',
    inputSchema: {
      type: 'object',
      required: ['input'],
      properties: {
        input: {
          type: 'string',
          description: 'Learner question, curiosity seed, or selected concept.',
        },
        ageProfile: {
          type: 'string',
          enum: ['elementary', 'teen', 'adult'],
          description: 'Target learner age tier for adapting all 3 external channels.',
        },
        language: {
          type: 'string',
          description: 'Target output language code or name (default: "en", optional: "he", "es", "fr", etc.).',
        },
      },
    },
  },
  {
    name: 'list_curated_sources',
    description:
      'List vetted, age-appropriate educational source domains used for elementary, teen, and adult curiosity routing.',
    inputSchema: {
      type: 'object',
      properties: {
        ageProfile: {
          type: 'string',
          enum: ['elementary', 'teen', 'adult'],
        },
      },
    },
  },
];

const CURATED_DOMAINS_SUMMARY: Record<AgeProfile, { read: string[]; video: string[]; practice: string[] }> = {
  elementary: {
    read: ['davidson.weizmann.ac.il', 'eureka.org.il', 'galim.org.il', 'ofek.cet.ac.il', 'he.khanacademy.org'],
    video: ['YouTube (כאן חינוכית / מכון דוידסון / לילדים, negative-filtered)'],
    practice: ['10fingers.co.il', 'matific.com', 'phet.colorado.edu (elementary)', 'galim.org.il'],
  },
  teen: {
    read: ['he.khanacademy.org', 'davidson.weizmann.ac.il', 'campus.gov.il', 'lib.cet.ac.il', 'he.wikipedia.org'],
    video: ['YouTube (אקדמיית קהאן / מכון דוידסון / קמפוס IL / שיעורים)'],
    practice: ['phet.colorado.edu/he', 'geogebra.org', 'desmos.com'],
  },
  adult: {
    read: ['he.wikipedia.org', 'en.wikipedia.org', 'britannica.com', 'ocw.mit.edu'],
    video: ['YouTube (Academic Lectures)'],
    practice: ['scholar.google.com'],
  },
};

async function executeSilentReasoningAgent(
  rawInput: string,
  ageProfile: AgeProfile,
  language = 'en'
) {
  const ai = getAiClient();
  if (!ai) {
    const err = new Error('No server agent key configured — connect an MCP server or Otari/OpenRouter key.');
    (err as Error & { code?: string }).code = 'NO_SERVER_KEY';
    throw err;
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: buildSilentReasoningPrompt(ageProfile, language),
    input: `Fresh stateless learning session input: "${rawInput}". Think silently through the underlying principles, discard the direct answer completely, and output strictly 2 curiosity-sparking standalone concepts with 3 age-adapted channels each.`,
    generation_config: {
      thinking_level: 'medium',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: LEARNING_BOARD_SCHEMA,
    },
    store: false,
  });

  const outputText = interaction.output_text?.trim();
  if (!outputText) {
    throw new Error('Agent returned empty structured output.');
  }

  const parsed = JSON.parse(outputText);
  return {
    domain: parsed.domain,
    conceptA: parsed.conceptA,
    conceptB: parsed.conceptB,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Allow cross-origin MCP clients to connect directly to /mcp
  app.use('/mcp', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, MCP-Protocol-Version');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  /**
   * GET /mcp — Machine-readable MCP Server discovery metadata
   */
  app.get('/mcp', (_req, res) => {
    res.json({
      name: 'learning-router-mcp',
      version: '2.0.0',
      protocolVersion: MCP_PROTOCOL_VERSION,
      transport: 'streamable-http',
      stateless: true,
      tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    });
  });

  /**
   * POST /mcp — Real Model Context Protocol (MCP) JSON-RPC 2.0 Streamable HTTP Endpoint
   */
  app.post('/mcp', async (req, res) => {
    const rpc = req.body;
    if (!rpc || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
      res.status(400).json({
        jsonrpc: '2.0',
        id: rpc?.id ?? null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' },
      });
      return;
    }

    const id = rpc.id ?? null;

    if (rpc.method === 'notifications/initialized') {
      res.status(202).end();
      return;
    }

    if (rpc.method === 'ping') {
      res.json({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (rpc.method === 'initialize') {
      res.json({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'learning-router-mcp',
            version: '2.0.0',
          },
        },
      });
      return;
    }

    if (rpc.method === 'tools/list') {
      res.json({
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_TOOLS },
      });
      return;
    }

    if (rpc.method === 'tools/call') {
      const toolName = rpc.params?.name;
      const args = rpc.params?.arguments || {};

      if (toolName === 'list_curated_sources') {
        const age: AgeProfile =
          args.ageProfile === 'elementary' || args.ageProfile === 'adult'
            ? args.ageProfile
            : 'teen';
        const payload = args.ageProfile
          ? { ageProfile: age, sources: CURATED_DOMAINS_SUMMARY[age] }
          : { sources: CURATED_DOMAINS_SUMMARY };
        res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(payload) }],
            structuredContent: payload,
            isError: false,
          },
        });
        return;
      }

      if (toolName === 'route_learning_concepts') {
        const rawInput = typeof args.input === 'string' ? args.input.trim() : '';
        const ageProfile: AgeProfile =
          args.ageProfile === 'elementary' || args.ageProfile === 'adult'
            ? args.ageProfile
            : 'teen';
        const language =
          typeof args.language === 'string' && args.language.trim()
            ? args.language.trim().slice(0, 32)
            : 'en';

        if (!rawInput || rawInput.length > 600) {
          res.json({
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: 'Please provide valid input (up to 600 characters).' }],
              isError: true,
            },
          });
          return;
        }

        try {
          const result = await executeSilentReasoningAgent(rawInput, ageProfile, language);
          res.json({
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(result) }],
              structuredContent: result,
              isError: false,
            },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : 'MCP tool execution error.';
          res.json({
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: message }],
              isError: true,
            },
          });
        }
        return;
      }

      res.status(404).json({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown MCP tool: ${String(toolName)}` },
      });
      return;
    }

    res.status(404).json({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Unknown MCP method: ${rpc.method}` },
    });
  });

  /**
   * Stateless Silent-Reasoning Learning Agent REST endpoint (store: false — zero server-side history).
   */
  app.post('/api/route-learning', async (req, res) => {
    const rawInput = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
    const rawAge = req.body?.ageProfile;
    const ageProfile: AgeProfile =
      rawAge === 'elementary' || rawAge === 'adult' ? rawAge : 'teen';
    const language =
      typeof req.body?.language === 'string' && req.body.language.trim()
        ? req.body.language.trim().slice(0, 32)
        : 'en';

    if (!rawInput || rawInput.length > 600) {
      res.status(400).json({ error: 'Please provide valid input (up to 600 characters).' });
      return;
    }

    try {
      const result = await executeSilentReasoningAgent(rawInput, ageProfile, language);
      res.json({
        ok: true,
        stateless: true,
        ...result,
      });
    } catch (err) {
      const typed = err as Error & { code?: string };
      if (typed.code === 'NO_SERVER_KEY') {
        res.status(503).json({ code: 'NO_SERVER_KEY', error: typed.message });
        return;
      }
      res.status(502).json({ error: typed.message || 'Learning agent error.' });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Learning Router server + MCP endpoint running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
