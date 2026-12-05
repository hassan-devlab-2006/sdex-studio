/**
 * Drag and drop state lives outside React.
 *
 * A block drag fires a dragOver event on every pointer move. While the hovered block was held in
 * the editor's own state, every one of those moves re-rendered the whole shell - toolbar, panels,
 * both previews, the library - and each of those renders walked the project trees again. Here the
 * store is the only thing that changes: the canvas overlay and the single block under the pointer
 * subscribe to it, and the rest of the editor does not render at all.
 */

export type DropPlace = "before" | "inside" | "after";
/**
 * What is being dragged. `ids` is the whole set when the block under the pointer is part of a
 * multi-selection, so a drag can move every selected block; `nodeId` is always the one grabbed.
 */
export type DraggedNode = { projectId: string; nodeId: string; ids?: string[] };
export type DropTarget = { projectId: string; nodeId: string; place?: DropPlace };
/** Where the pointer is, in viewport coordinates, plus the width of whatever it is over. */
export type DropPointer = { x: number; y: number; left: number; width: number };

/**
 * `alt` is the modifier that turns any drop into a copy. It is kept here because the toolbar line
 * and the drop both have to agree on it, and it is refreshed from every dragOver event as well as
 * from keydown/keyup, so it is never stale between pointer moves.
 */
type DragState = { drag: DraggedNode | null; drop: DropTarget | null; pointer: DropPointer | null; alt: boolean };

const idle: DragState = { drag: null, drop: null, pointer: null, alt: false };

let state: DragState = idle;
const listeners = new Set<() => void>();

function publish(next: DragState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export const dragStore = {
  /** The whole state. The object only changes when something actually changed, so it is safe to hold as a snapshot. */
  get(): DragState {
    return state;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  begin(drag: DraggedNode) {
    const cur = state.drag;
    if (cur && cur.projectId === drag.projectId && cur.nodeId === drag.nodeId) return;
    publish({ drag, drop: null, pointer: null, alt: state.alt });
  },
  /** Whether Alt is held right now, and so whether this drop copies. */
  setAlt(alt: boolean) {
    if (state.alt === alt) return;
    publish({ ...state, alt });
  },
  /**
   * Called on every dragOver. The pointer position is published on every move so the insertion line
   * can follow the cursor; the drop target only gets a new object when the block or the edge under
   * the pointer actually changed, so subscribers that draw the highlight do not re-render on a move.
   */
  over(drop: DropTarget | null, pointer: DropPointer | null) {
    const cur = state.drop;
    const same =
      (cur === null && drop === null) ||
      (cur !== null && drop !== null && cur.projectId === drop.projectId && cur.nodeId === drop.nodeId && cur.place === drop.place);
    publish({ drag: state.drag, drop: same ? cur : drop, pointer, alt: state.alt });
  },
  end() {
    if (state.drag === null && state.drop === null && state.pointer === null && !state.alt) return;
    publish(idle);
  },
};

/**
 * Snapshot getters stay at module level so subscribers read primitives: React re-renders a
 * subscriber only when the value it read actually changed.
 */
export const dropNodeId = () => state.drop?.nodeId ?? null;
export const dropPlace = () => state.drop?.place ?? null;
export const dropTarget = () => state.drop;
export const dragPointer = () => state.pointer;
export const isDragging = () => state.drag !== null;
export const dragNodeId = () => state.drag?.nodeId ?? null;
export const dragIds = () => state.drag?.ids ?? null;
export const dragProjectId = () => state.drag?.projectId ?? null;
export const dragAlt = () => state.alt;
