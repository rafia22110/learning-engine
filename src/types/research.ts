export type AgeProfile = 'elementary' | 'teen' | 'adult';

export type ChannelType = 'read' | 'video' | 'practice';

export type ModelProvider = 'openrouter' | 'otari' | 'perplexity' | 'mcp';

export interface ResearchChannel {
  type: ChannelType;
  title: string;
  url: string;
  desc: string;
}

export interface ConceptNode {
  title: string;
  tag?: string;
  channels: [ResearchChannel, ResearchChannel, ResearchChannel] | ResearchChannel[];
}

export interface ResearchBoardPayload {
  conceptA: ConceptNode;
  conceptB: ConceptNode;
}

/**
 * Stateless ephemeral board state:
 * Holds ONLY the 2 standalone concepts (A and B) and their 3 external channels.
 * Never retains the original question, final conclusion, or session history.
 */
export interface ActiveBoardState {
  sessionId: number;
  conceptA: {
    title: string;
    tag: string;
    channels: [ResearchChannel, ResearchChannel, ResearchChannel];
  };
  conceptB: {
    title: string;
    tag: string;
    channels: [ResearchChannel, ResearchChannel, ResearchChannel];
  };
  source: 'preset' | 'ai-router' | 'mcp-agent' | 'external-agent';
  presetIndex: number;
}

export interface McpToolInfo {
  name: string;
  description?: string;
}

export interface ModelSettings {
  provider: ModelProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
  mcpUrl: string;
  mcpToolName: string;
  mcpAuthToken: string;
}

export interface SiteActionDescriptor {
  name: string;
  description: string;
  effect: 'read' | 'write';
  inputSchema: Record<string, unknown>;
}

export interface SiteActionsBridge {
  renderResearchBoard: (payload: ResearchBoardPayload) => void;
  getState: () => Record<string, unknown>;
  setAgeProfile: (age: AgeProfile) => void;
  selectConcept: (side: 'A' | 'B') => Promise<void>;
  routeQuestion: (query: string) => Promise<void>;
}

export interface SiteActionsAPI {
  spec: string;
  version: string;
  listActions: () => SiteActionDescriptor[];
  getAction: (name: string) => SiteActionDescriptor | null;
  execute: (name: string, args?: Record<string, unknown>) => Promise<unknown>;
  bindAppBridge: (bridge: SiteActionsBridge) => void;
  unbindAppBridge: () => void;
}

declare global {
  interface Window {
    renderResearchBoard?: (payload: ResearchBoardPayload) => {
      ok: boolean;
      rendered: boolean;
      antiOffloadingVerified: boolean;
      statelessSession: boolean;
      conceptA: string;
      conceptB: string;
      channelCountPerConcept: number;
    };
    SiteActions?: SiteActionsAPI;
    __AGENTIC_WEB_SITE_ACTIONS__?: SiteActionsAPI;
  }
}
