/**
 * Finding a block's element when it may be inside a shadow root.
 *
 * A shadow root is a boundary for every selector: `document.querySelector` stops at the host, so a
 * block mounted inside one cannot be found from the page. The canvas needs that lookup in two places -
 * the agent's ghost cursor has to know where a block is, and the delete animation flies out of the
 * block's box - and both work off an element found by id.
 *
 * So the search opens every shadow root it meets on the way down. It is bounded: the canvas is a
 * handful of sections, not a document to crawl.
 */

const MAX_ROOTS = 64;

/** Every element matching `selector`, including inside open shadow roots, depth first. */
export function queryAllDeep(selector: string, root: ParentNode = document): Element[] {
  const out: Element[] = [];
  const seen = new Set<ParentNode>();
  const walk = (scope: ParentNode) => {
    if (seen.has(scope) || seen.size > MAX_ROOTS) return;
    seen.add(scope);
    out.push(...scope.querySelectorAll(selector));
    for (const element of scope.querySelectorAll("*")) {
      const shadow = (element as Element & { shadowRoot?: ShadowRoot | null }).shadowRoot;
      if (shadow) walk(shadow);
    }
  };
  walk(root);
  return out;
}

/** The element for a block id, wherever it is mounted. */
export function findNodeElement(nodeId: string, root: ParentNode = document): HTMLElement | null {
  return (queryAllDeep(`[data-forge-id="${CSS.escape(nodeId)}"]`, root)[0] as HTMLElement | undefined) ?? null;
}

/**
 * Whether an event happened inside `element`, across shadow boundaries. A click that retargets to a
 * shadow host is still a click inside the section the host stands for, and `contains` cannot see it.
 */
export function composedInside(event: Event, element: Element | null): boolean {
  if (!element) return false;
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  if (path.length) return path.includes(element);
  const target = event.target as Node | null;
  return !!target && element.contains(target);
}

/** The element an event actually started on, across shadow boundaries. */
export function composedTarget(event: Event): Element | null {
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  const first = path[0];
  if (first instanceof Element) return first;
  return event.target instanceof Element ? event.target : null;
}
