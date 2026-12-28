"use client";

/**
 * A section mounted in its own shadow root.
 *
 * A shadow root is the only real isolation the browser gives: the page's stylesheet does not reach
 * inside it, and nothing inside reaches out. That is exactly what a section imported from another
 * site wants, which is why this is here.
 *
 * It is off, and it stays off until the canvas can work inside a shadow root. The editor draws the
 * selection, drop-target, drag-source and just-dropped rings from the app stylesheet (app/globals.css,
 * every one of them scoped to `.forge-canvas-root [data-selected]` and friends), and those rules do
 * not cross a shadow boundary: a section mounted here would lose all four rings. The canvas also finds
 * a block by id with `document.querySelector('[data-forge-id=...]')` in two places - the agent's ghost
 * cursor, and the box the delete animation flies out of - and that lookup does not cross a shadow
 * boundary either. A text session is ProseMirror, which resolves its selection from the document
 * rather than from a shadow tree.
 *
 * So the default path is the scoped `@layer` in styleIsolation: it needs none of that, and it gives
 * the same guarantee for the case that actually happens - one site's rules trying to outrank another's.
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { isolateImportedStylesheet, sourceScopeId } from "@/lib/editor/styleIsolation";

/**
 * Flip this on only together with a shadow-aware element lookup and rings drawn inside the shadow
 * tree. Until then it is a working mount that the canvas cannot drive.
 */
export const SHADOW_SECTIONS = false;

/**
 * The canvas rings, repeated inside the shadow tree.
 *
 * The editor draws selection, drop target, drag source and just-dropped from the app stylesheet, and
 * those rules stop at the host. Without a copy in here a section mounted in a shadow root would look
 * dead: no ring when it is selected, nothing when it is a drop target. Only the four marks, so the
 * host's look does not come in through the back door.
 */
const SHADOW_RINGS = `
[data-selected="true"], [data-selected="true"]:hover {
  outline: 2px solid var(--accent, var(--c-teal-3)) !important;
  outline-offset: -2px;
  box-shadow: 0 0 0 3px rgba(94, 234, 212, 0.22) !important;
}
[data-drop="inside"], [data-drop="inside"]:hover, [data-drop="true"] {
  outline: 2px dashed var(--accent, var(--c-teal-3)) !important;
  outline-offset: -2px;
  background: rgba(94, 234, 212, 0.1) !important;
}
[data-dragsource="true"] {
  outline: 2px dashed var(--accent, var(--c-teal-3)) !important;
  outline-offset: 2px;
  opacity: 0.55;
}
[data-dropped="true"] {
  outline: 2px solid var(--accent, var(--c-teal-3)) !important;
  outline-offset: 0;
}
`;

/**
 * A shadow root cannot declare a font: `@font-face` inside one is unreliable across browsers, so the
 * faces stay declared in the top document and the sheet in here only uses them. `@import` goes for
 * the same reason: it would fetch a stylesheet into the boundary.
 */
function withoutFaces(css: string): string {
  return css.replace(/@font-face\s*\{[^{}]*\}/gi, "").replace(/@import[^;]*;/gi, "");
}

export function ShadowSection({
  projectId,
  css,
  children,
}: {
  projectId: string;
  css?: string;
  children: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [mount, setMount] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    let container = root.querySelector<HTMLElement>("[data-sdex-shadow-container]");
    if (!container) {
      container = document.createElement("div");
      container.dataset.sdexShadowContainer = "";
      container.dataset.sdexSrc = sourceScopeId(projectId);
      // Inherited properties cross into a shadow tree. Typography is meant to: the section sits in
      // the site it landed in. Pinning these keeps that inheritance explicit rather than accidental.
      container.style.font = "inherit";
      container.style.color = "inherit";
      root.appendChild(container);
    }
    setMount(container);
  }, [projectId]);

  useEffect(() => {
    const host = hostRef.current;
    const root = host?.shadowRoot;
    if (!root || !css || !css.trim()) return;
    const isolated = isolateImportedStylesheet(withoutFaces(css), projectId);
    if (typeof CSSStyleSheet !== "undefined" && "replaceSync" in CSSStyleSheet.prototype && "adoptedStyleSheets" in root) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(isolated);
      root.adoptedStyleSheets = [sheet];
      return () => {
        root.adoptedStyleSheets = [];
      };
    }
    const style = document.createElement("style");
    style.textContent = isolated;
    root.prepend(style);
    return () => style.remove();
  }, [css, projectId]);

  // The canvas marks belong to the mount, not to the imported sheet: a section with no CSS of its own
  // still has to show that it is selected.
  useEffect(() => {
    const root = hostRef.current?.shadowRoot;
    if (!root) return;
    const style = document.createElement("style");
    style.dataset.sdexRings = "";
    style.textContent = SHADOW_RINGS;
    root.appendChild(style);
    return () => style.remove();
  }, []);

  return (
    <div ref={hostRef} data-sdex-shadow={sourceScopeId(projectId)} style={{ display: "contents" }}>
      {mount ? createPortal(children, mount) : null}
    </div>
  );
}
