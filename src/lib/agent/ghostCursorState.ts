/**
 * State machine for SDEX Studio's live in-app Agent Ghost Cursor & activity trail.
 *
 * Keeps agent visibility strictly inside the application canvas (no OS mouse control)
 * while giving users real-time feedback on every section/node the agent inspects or edits.
 */

export type GhostCursorPhase = "idle" | "moving" | "hovering" | "acting" | "done" | "error";
export type AgentActionTier = "safe" | "risky" | "destructive";

/**
 * The window event the chat uses to drive the cursor. The pane and the canvas are separate trees, and
 * a write lands in the pane's tool loop, so the step travels as an event rather than through props
 * threaded down from the editor shell.
 */
export const GHOST_STEP_EVENT = "forge:agent-step";
export type GhostStep = {
  toolName: string;
  label: string;
  phase: GhostCursorPhase;
  tier?: AgentActionTier;
  target: GhostCursorTarget;
};

export interface GhostCursorTarget {
  readonly projectId: string;
  readonly nodeId?: string;
  readonly x?: number;
  readonly y?: number;
}

export interface AgentActivityItem {
  readonly id: string;
  readonly toolName: string;
  readonly label: string;
  readonly tier: AgentActionTier;
  readonly phase: GhostCursorPhase;
  readonly target: GhostCursorTarget;
  readonly timestamp: number;
}

export interface GhostCursorState {
  readonly visible: boolean;
  readonly phase: GhostCursorPhase;
  readonly activeTool?: string;
  readonly activeLabel?: string;
  readonly activeTier: AgentActionTier;
  readonly target: GhostCursorTarget | null;
  readonly trail: readonly AgentActivityItem[];
  readonly maxTrail: number;
}

let activitySeq = 0;
function nextActivityId(): string {
  activitySeq += 1;
  return `act_${Date.now().toString(36)}_${activitySeq.toString(36)}`;
}

export function createGhostCursorState(maxTrail = 40): GhostCursorState {
  return {
    visible: false,
    phase: "idle",
    activeTier: "safe",
    target: null,
    trail: [],
    maxTrail: Math.max(1, maxTrail),
  };
}

export function emitGhostCursorEvent(
  state: GhostCursorState,
  event: {
    toolName: string;
    label: string;
    phase: GhostCursorPhase;
    tier?: AgentActionTier;
    target: GhostCursorTarget;
  },
): GhostCursorState {
  const tier = event.tier ?? "safe";
  const item: AgentActivityItem = {
    id: nextActivityId(),
    toolName: event.toolName,
    label: event.label,
    tier,
    phase: event.phase,
    target: event.target,
    timestamp: Date.now(),
  };

  const nextTrail = [...state.trail, item];
  const cappedTrail =
    nextTrail.length > state.maxTrail
      ? nextTrail.slice(nextTrail.length - state.maxTrail)
      : nextTrail;

  return {
    ...state,
    visible: event.phase !== "idle",
    phase: event.phase,
    activeTool: event.toolName,
    activeLabel: event.label,
    activeTier: tier,
    target: event.target,
    trail: cappedTrail,
  };
}

export function resetGhostCursor(state: GhostCursorState): GhostCursorState {
  return {
    ...state,
    visible: false,
    phase: "idle",
    activeTool: undefined,
    activeLabel: undefined,
    activeTier: "safe",
    target: null,
  };
}
