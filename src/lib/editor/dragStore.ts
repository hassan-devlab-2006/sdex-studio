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
export type DraggedNode = { projectId: string; nodeId: string };
export type DropTarget = { projectId: string; nodeId: string; place?: DropPlace };

type DragState = { drag: DraggedNode | null; drop: DropTarget | null };

const idle: DragState = { drag: null, drop: null };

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
    publish({ drag, drop: null });
  },
  /** Called on every dragOver: a move over the block and edge already marked publishes nothing. */
  over(drop: DropTarget) {
    const cur = state.drop;
    if (cur && cur.projectId === drop.projectId && cur.nodeId === drop.nodeId && cur.place === drop.place) return;
    publish({ drag: state.drag, drop });
  },
  end() {
    if (state.drag === null && state.drop === null) return;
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
export const isDragging = () => state.drag !== null;
