/**
 * Learning Router — Official Google A2UI v1.0 Custom Catalog & Surface Builder.
 *
 * Security & Anti-Offloading Boundary:
 * This catalog contains ONLY three trusted components:
 *   1. LearningBoard (symmetric 3-column container)
 *   2. ConceptCube   (clean standalone statement ONLY — zero tag, zero category, zero chat)
 *   3. ChannelCard   (age-adapted external research door: read / video / practice)
 *
 * Because NO chat bubble, paragraph, or answer widget exists in this catalog,
 * A2UI's MessageProcessor structurally rejects any free-form text or Socratic UI.
 */

import { createContext, useContext } from 'react';
import { z } from 'zod';
import { Catalog } from '@a2ui/web_core';
import { CommonSchemas } from '@a2ui/web_core/v1_0';
import { createComponentImplementation } from '@a2ui/react';
import {
  ArrowUpLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  FlaskConical,
  Gamepad2,
  GraduationCap,
  PlayCircle,
} from 'lucide-react';
import type { ActiveBoardState, AgeProfile, ResearchChannel } from '../types/research';
import type { ActiveRoutePreview } from '../components/RoutingModal';

export const LEARNING_A2UI_CATALOG_ID =
  'https://learning-engine-beta.vercel.app/a2ui/catalog/v1.json';
export const LEARNING_SURFACE_ID = 'learning-router-board';

export interface A2uiBoardBridge {
  ageProfile: AgeProfile;
  isRtl: boolean;
  isRouting: boolean;
  selectedSide: 'A' | 'B' | null;
  labels: {
    channelsConceptA: string;
    channelsConceptB: string;
    conceptALabel: string;
    conceptBLabel: string;
    selectConceptATitle: string;
    selectConceptBTitle: string;
  };
  onSelectConcept: (side: 'A' | 'B') => void;
  onOpenChannel: (preview: ActiveRoutePreview) => void;
}

export const A2uiBoardBridgeContext = createContext<A2uiBoardBridge | null>(null);

function getChannelIcon(type: string, ageProfile: AgeProfile) {
  if (type === 'read') return BookOpen;
  if (type === 'video') return PlayCircle;
  if (ageProfile === 'elementary') return Gamepad2;
  if (ageProfile === 'adult') return GraduationCap;
  return FlaskConical;
}

/* ============================================================================
 * 1. ConceptCube — Clean standalone statement ONLY (zero tag / zero category)
 * ============================================================================ */
export const ConceptCubeApi = {
  name: 'ConceptCube',
  schema: z.object({
    side: CommonSchemas.DynamicString,
    statement: CommonSchemas.DynamicString,
  }),
};

export const ConceptCubeImpl = createComponentImplementation(ConceptCubeApi, ({ props }) => {
  const bridge = useContext(A2uiBoardBridgeContext);
  const side: 'A' | 'B' = props.side === 'B' ? 'B' : 'A';
  const isA = side === 'A';
  const selected = bridge?.selectedSide === side;
  const statement = props.statement ?? '';

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className={`w-full liquid-glass rounded-3xl p-6 sm:p-7 flex flex-col items-center justify-center text-center min-h-[230px] sm:min-h-[260px] border-t-2 ${
          isA ? 'border-t-sky-400/50' : 'border-t-indigo-400/50'
        } relative overflow-hidden group transition-all ${
          selected ? 'ring-2 ring-emerald-400/75 shadow-lg shadow-emerald-900/30' : ''
        }`}
      >
        <div
          className={`absolute -top-12 ${isA ? '-right-12 bg-sky-500/10 group-hover:bg-sky-500/20' : '-left-12 bg-indigo-500/10 group-hover:bg-indigo-500/20'} w-32 h-32 rounded-full blur-2xl transition-colors pointer-events-none`}
        />

        <span
          className={`text-xs tracking-wide font-semibold mb-4 ${
            isA ? 'text-sky-400/90' : 'text-indigo-400/90'
          }`}
        >
          {isA ? bridge?.labels.conceptALabel : bridge?.labels.conceptBLabel}
        </span>

        <div
          className={`w-20 h-20 hex-badge bg-gradient-to-br ${
            isA
              ? 'from-sky-500/20 to-indigo-500/20 border-sky-400/40 shadow-sky-900/30'
              : 'from-indigo-500/20 to-purple-500/20 border-indigo-400/40 shadow-indigo-900/30'
          } border flex items-center justify-center mb-4 shadow-lg`}
        >
          <span
            className={`text-xl font-extrabold tracking-wider ${
              isA ? 'text-sky-200' : 'text-indigo-200'
            }`}
          >
            {isA ? 'DC-A' : 'DC-B'}
          </span>
        </div>

        {/* Clean statement ONLY — zero tag, zero category, zero answer */}
        <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug text-balance">
          {statement}
        </h2>
      </div>

      <button
        type="button"
        disabled={bridge?.isRouting}
        aria-pressed={selected}
        onClick={() => bridge?.onSelectConcept(side)}
        title={isA ? bridge?.labels.selectConceptATitle : bridge?.labels.selectConceptBTitle}
        aria-label={`${isA ? bridge?.labels.conceptALabel : bridge?.labels.conceptBLabel}: ${statement}`}
        className={`w-12 h-12 rounded-full disabled:opacity-50 border flex items-center justify-center transition-all duration-200 shadow-lg cursor-pointer ${
          selected
            ? 'bg-emerald-500 border-emerald-300 text-slate-950 scale-105 shadow-emerald-500/40'
            : 'bg-emerald-500/15 hover:bg-emerald-500 border-emerald-500/40 text-emerald-400 hover:text-slate-950 shadow-emerald-900/20 hover:scale-105'
        }`}
      >
        <Check className="w-6 h-6 stroke-[2.5]" />
      </button>
    </div>
  );
});

/* ============================================================================
 * 2. ChannelCard — External age-adapted learning channel (read/video/practice)
 * ============================================================================ */
export const ChannelCardApi = {
  name: 'ChannelCard',
  schema: z.object({
    side: CommonSchemas.DynamicString,
    channelType: CommonSchemas.DynamicString,
    title: CommonSchemas.DynamicString,
    url: CommonSchemas.DynamicString,
    desc: CommonSchemas.DynamicString,
    conceptTitle: CommonSchemas.DynamicString,
  }),
};

export const ChannelCardImpl = createComponentImplementation(ChannelCardApi, ({ props }) => {
  const bridge = useContext(A2uiBoardBridgeContext);
  const side: 'A' | 'B' = props.side === 'B' ? 'B' : 'A';
  const chType: ResearchChannel['type'] =
    props.channelType === 'read' || props.channelType === 'video' ? props.channelType : 'practice';
  const Icon = getChannelIcon(chType, bridge?.ageProfile || 'teen');
  const isSky = side === 'A';

  return (
    <button
      type="button"
      onClick={() =>
        bridge?.onOpenChannel({
          side,
          conceptTitle: props.conceptTitle ?? '',
          channel: {
            type: chType,
            title: props.title ?? '',
            url: props.url ?? 'https://www.google.com',
            desc: props.desc ?? '',
          },
        })
      }
      className={`w-full liquid-glass-card rounded-2xl p-4 flex items-center gap-3.5 text-start cursor-pointer ${
        isSky ? 'hover:border-sky-400/40' : 'hover:border-indigo-400/40'
      } group`}
    >
      <div
        className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
          isSky
            ? 'bg-sky-500/15 text-sky-400 border-sky-500/25'
            : 'bg-indigo-500/15 text-indigo-400 border-indigo-500/25'
        }`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-100 truncate">{props.title ?? ''}</h3>
          {bridge?.isRtl ? (
            <ArrowUpLeft className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-200 transition-colors shrink-0" />
          ) : (
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-200 transition-colors shrink-0" />
          )}
        </div>
        <p className="text-xs text-slate-400 truncate mt-0.5">{props.desc ?? ''}</p>
      </div>
    </button>
  );
});

/* ============================================================================
 * 3. LearningBoard — Root A2UI Surface Layout (3 Channels A | 2 Cubes | 3 Channels B)
 * ============================================================================ */
export const LearningBoardApi = {
  name: 'LearningBoard',
  schema: z.object({
    channelsA: CommonSchemas.ChildList,
    cubeA: CommonSchemas.ComponentId,
    cubeB: CommonSchemas.ComponentId,
    channelsB: CommonSchemas.ChildList,
  }),
};

export const LearningBoardImpl = createComponentImplementation(
  LearningBoardApi,
  ({ props, buildChild }) => {
    const bridge = useContext(A2uiBoardBridgeContext);
    const toChildId = (ref: unknown): string | null => {
      if (typeof ref === 'string') return ref;
      if (ref && typeof ref === 'object' && 'id' in ref && typeof (ref as { id?: unknown }).id === 'string') {
        return (ref as { id: string }).id;
      }
      return null;
    };

    const leftIds = (Array.isArray(props.channelsA) ? props.channelsA : [])
      .map(toChildId)
      .filter((id): id is string => Boolean(id));
    const rightIds = (Array.isArray(props.channelsB) ? props.channelsB : [])
      .map(toChildId)
      .filter((id): id is string => Boolean(id));
    const cubeAId = toChildId(props.cubeA);
    const cubeBId = toChildId(props.cubeB);

    return (
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Concept A Channels */}
        <section className="lg:col-span-3 flex flex-col gap-3.5 order-2 lg:order-1">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-sky-400 tracking-wide">
              {bridge?.labels.channelsConceptA}
            </span>
          </div>
          <div className="flex flex-col gap-3">{leftIds.map((id) => buildChild(id))}</div>
        </section>

        {/* Center: Exactly 2 Symmetric Concept Cubes (A & B) */}
        <section className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6 order-1 lg:order-2 my-2 lg:my-0">
          {cubeAId ? buildChild(cubeAId) : null}
          {cubeBId ? buildChild(cubeBId) : null}
        </section>

        {/* Concept B Channels */}
        <section className="lg:col-span-3 flex flex-col gap-3.5 order-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-indigo-400 tracking-wide">
              {bridge?.labels.channelsConceptB}
            </span>
          </div>
          <div className="flex flex-col gap-3">{rightIds.map((id) => buildChild(id))}</div>
        </section>
      </div>
    );
  }
);

/* ============================================================================
 * Exported Strict A2UI v1.0 Catalog
 * ============================================================================ */
export const learningRouterA2uiCatalog = new Catalog(
  LEARNING_A2UI_CATALOG_ID,
  '1.0',
  [LearningBoardImpl, ConceptCubeImpl, ChannelCardImpl],
  []
);

/**
 * Converts a stateless board state into standard A2UI v1.0 protocol messages.
 * Always deletes the previous surface first so ZERO prior surface state survives.
 */
export function buildLearningSurfaceMessages(board: ActiveBoardState, deleteFirst = false) {
  const messages: Record<string, unknown>[] = [];
  if (deleteFirst) {
    messages.push({
      version: '1.0',
      deleteSurface: { surfaceId: LEARNING_SURFACE_ID },
    });
  }

  messages.push(
    {
      version: '1.0',
      createSurface: {
        surfaceId: LEARNING_SURFACE_ID,
        catalogId: LEARNING_A2UI_CATALOG_ID,
      },
    },
    {
      version: '1.0',
      updateComponents: {
        surfaceId: LEARNING_SURFACE_ID,
        components: [
          {
            id: 'root',
            component: 'LearningBoard',
            channelsA: ['ch-a-0', 'ch-a-1', 'ch-a-2'],
            cubeA: 'cube-a',
            cubeB: 'cube-b',
            channelsB: ['ch-b-0', 'ch-b-1', 'ch-b-2'],
          },
          {
            id: 'cube-a',
            component: 'ConceptCube',
            side: 'A',
            statement: { '@path': '/conceptA/title' },
          },
          {
            id: 'cube-b',
            component: 'ConceptCube',
            side: 'B',
            statement: { '@path': '/conceptB/title' },
          },
          ...[0, 1, 2].map((i) => ({
            id: `ch-a-${i}`,
            component: 'ChannelCard',
            side: 'A',
            channelType: { '@path': `/conceptA/channels/${i}/type` },
            title: { '@path': `/conceptA/channels/${i}/title` },
            url: { '@path': `/conceptA/channels/${i}/url` },
            desc: { '@path': `/conceptA/channels/${i}/desc` },
            conceptTitle: { '@path': '/conceptA/title' },
          })),
          ...[0, 1, 2].map((i) => ({
            id: `ch-b-${i}`,
            component: 'ChannelCard',
            side: 'B',
            channelType: { '@path': `/conceptB/channels/${i}/type` },
            title: { '@path': `/conceptB/channels/${i}/title` },
            url: { '@path': `/conceptB/channels/${i}/url` },
            desc: { '@path': `/conceptB/channels/${i}/desc` },
            conceptTitle: { '@path': '/conceptB/title' },
          })),
        ],
      },
    },
    {
      version: '1.0',
      updateDataModel: {
        surfaceId: LEARNING_SURFACE_ID,
        path: '/',
        value: {
          conceptA: {
            title: board.conceptA.title,
            channels: board.conceptA.channels.slice(0, 3),
          },
          conceptB: {
            title: board.conceptB.title,
            channels: board.conceptB.channels.slice(0, 3),
          },
        },
      },
    }
  );

  return messages;
}
