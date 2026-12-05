/**
 * Which block has a text session open.
 *
 * The canvas is drawn as a memoized tree: a block only re-renders when its own node, its selection
 * or its drop state changes. A session is none of those, so it gets the same treatment as the drag
 * state: a tiny store the blocks read for themselves. Only the block that gains or loses the
 * session redraws, and it redraws because it asked, not because something above it happened to.
 */

type Session = { projectId: string; nodeId: string } | null;

let current: Session = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export const editStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** The id of the block being written in, or null. A primitive, so React can compare it. */
  nodeId(): string | null {
    return current ? current.nodeId : null;
  },
  projectId(): string | null {
    return current ? current.projectId : null;
  },
  get(): Session {
    return current;
  },
  set(next: Session) {
    if (next === current) return;
    if (next && current && next.nodeId === current.nodeId) return;
    if (!next && !current) return;
    current = next;
    emit();
  },
};
