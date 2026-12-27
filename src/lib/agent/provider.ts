/**
 * The model behind the in-product chat.
 *
 * This file is the seam, and only the seam: what a conversation looks like, what a provider has to
 * implement, and what the chat does when no provider is connected. No vendor SDK is imported and no
 * key is read here. Connecting a model means writing one `ModelProvider` and registering it, which
 * is a switch, not a rebuild.
 */

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  at: number;
  /** Still arriving: the composer stays locked and the last line shows a caret. */
  streaming?: boolean;
  /** A failed turn keeps the words that did arrive and the reason underneath them. */
  error?: string;
  /** The person stopped it: what had arrived stays, with a quiet marker and no error. */
  stopped?: boolean;
};

/** One tool the model asked for, and what came back. Drawn as a card inside the turn. */
export type ToolCall = {
  id: string;
  name: string;
  /** The arguments as the model sent them, already parsed when it sent JSON. */
  input?: unknown;
  result?: unknown;
  state: "running" | "done" | "error";
  error?: string;
};

export type ChatTurn = ChatMessage & {
  tools?: ToolCall[];
  /** The run as events, so any renderer can rebuild the message from the same stream. */
  events?: import("./dispatcher").RunEvent[];
  /** What the agent said it needed, in its own words, shown in the same turn. */
  notes?: import("./reports").AgentNote[];
  /** Writes that came back applied when the run ended, and calls still in flight. */
  applied?: number;
  pending?: number;
  /** Seconds until the next attempt, while a rate limit or an outage is being waited out. */
  retryIn?: number;
  /** The run has gone quiet for long enough that the pane says so and offers to resume. */
  stalled?: boolean;
};

/** What goes on the wire: the visible turns plus the tool calls and their results. */
export type WireMessage =
  | { role: "user" | "assistant"; text: string; toolCalls?: { id: string; name: string; arguments: string }[] }
  | { role: "tool"; text: string; toolCallId: string };

export type ChatRequest = {
  messages: WireMessage[];
  /** The tools the model may call this turn. */
  tools?: { name: string; description: string; parameters: unknown }[];
  /** What the agent is looking at: the project, the selection, the open page. */
  context?: {
    projectId: string;
    projectName: string;
    page: string;
    selection: string[];
    /** What the selected blocks are, not just how many: the agent cannot name a block it cannot see. */
    selectionNodes?: { id: string; type: string; name: string; path?: string; text?: string }[];
    /** The document as it stands, and how it was sent: the whole tree or an outline over the budget. */
    tree?: string;
    /** A JPEG data URL of the window, when the person turned the agent's eyes on. */
    screenshot?: string;
    treeMode?: "full" | "outline";
    treeTokens?: number;
    /** What this run has already made, so ids come from the run and not from a re-read. */
    run?: {
      projectId?: string;
      projectName?: string;
      pages?: string[];
      sections?: string[];
      /** The run's page plan and what each page carries right now, recomputed from the document. */
      plan?: { name: string; status: string; sections: number; blocks: number }[];
    };
  };
  system?: string;
  signal?: AbortSignal;
};

/**
 * What a provider reports while a turn is being written. The chat renders these as they arrive;
 * a provider that cannot stream can send one text event and a done.
 */
export type StreamEvent =
  | { type: "text"; delta: string }
  | { type: "tool-start"; call: { id: string; name: string; input?: unknown } }
  | { type: "tool-result"; id: string; result?: unknown; error?: string }
  | { type: "error"; message: string }
  | { type: "done" };

export type ModelProvider = {
  /** Stable id, e.g. "anthropic" or "openai". */
  id: string;
  /** What the person sees in the chat header, e.g. "Claude". */
  label: string;
  /** The model this provider is set to use, shown in the header so nobody has to guess. */
  model: string;
  /** Write one turn. Resolve when the turn is finished or aborted. */
  stream(request: ChatRequest, onEvent: (event: StreamEvent) => void): Promise<void>;
};

let current: ModelProvider | null = null;

export const providerRegistry = {
  /** The connected provider, or null. Null is the honest state until somebody connects one. */
  get(): ModelProvider | null {
    return current;
  },
  /** Called once a provider is written and the person has chosen it. Nothing calls it yet. */
  set(provider: ModelProvider | null) {
    current = provider;
  },
};

/** What the composer says when there is nothing behind it. */
export const NO_PROVIDER_LINE = "No model is connected yet. Your message stays here until one is.";
