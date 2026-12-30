"use client";

import { addLine, bumpLine, cartCount, cartTotal, fmtMoney, type Cart } from "@/lib/cartUtil";
import { safeImageSrc } from "@/lib/ast/validate";
import { Component, createContext, memo, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties, DragEvent, ReactNode } from "react";
import { ELEMENTS } from "@/lib/ast/registry";
import { ICON_MAP } from "@/lib/ast/icons";
import { LazyMascot } from "@/components/mascot/LazyMascot";
import { styleToCss } from "@/lib/ast/style";
import { importedStyleSheets, SECTION_PERF_STYLE, sourceScopeId } from "@/lib/editor/styleIsolation";
import { SHADOW_SECTIONS, ShadowSection } from "./ShadowSection";
import { composedTarget } from "@/lib/editor/domLookup";
import { countRender } from "@/lib/editor/renderCount";
import { responsiveHooks } from "@/lib/ast/responsive";
import type { ForgeNode } from "@/lib/ast/types";
import { TextEditor } from "./TextEditor";
import { editStore } from "@/lib/editor/editStore";
import { useIsSelected } from "@/lib/editor/selectionStore";
import { collectFonts, fontFaceCss, googleFontsHref, hasLocalFont, onGoogleFonts } from "@/lib/fonts";
import { dragNodeId, dragStore, dropNodeId, dropPlace } from "@/lib/editor/dragStore";

const fontRefs = new Map<string, number>();

type OptionalPackCategory = "company" | "characters";
const optionalPackInstalled = new Map<OptionalPackCategory, boolean>();
const optionalPackListeners = new Set<() => void>();
let optionalPackStatusLoaded = false;
let optionalPackStatusRequest: Promise<void> | null = null;

function subscribeOptionalPackStatus(listener: () => void) {
  optionalPackListeners.add(listener);
  return () => optionalPackListeners.delete(listener);
}
function setOptionalPackInstalled(category: OptionalPackCategory, installed: boolean) {
  if (optionalPackInstalled.get(category) === installed) return;
  optionalPackInstalled.set(category, installed);
  optionalPackListeners.forEach((listener) => listener());
}
function refreshOptionalPackStatus(): Promise<void> {
  if (optionalPackStatusLoaded) return Promise.resolve();
  if (optionalPackStatusRequest) return optionalPackStatusRequest;
  optionalPackStatusRequest = (async () => {
    try {
      const response = await fetch("/api/v1/pack", { cache: "no-store" });
      if (!response.ok) return;
      const body = await response.json() as { packs?: { category: string; installed: boolean }[] };
      for (const pack of body.packs ?? []) {
        if ((pack.category === "company" || pack.category === "characters") && typeof pack.installed === "boolean") {
          setOptionalPackInstalled(pack.category, pack.installed);
        }
      }
    } catch { /* optional art falls back cleanly when the local status endpoint is unavailable */ }
    finally {
      optionalPackStatusLoaded = true;
      optionalPackStatusRequest = null;
    }
  })();
  return optionalPackStatusRequest;
}
function useOptionalPackInstalled(category: OptionalPackCategory): boolean {
  const installed = useSyncExternalStore(
    subscribeOptionalPackStatus,
    () => optionalPackInstalled.get(category) ?? false,
    () => false,
  );
  useEffect(() => {
    void refreshOptionalPackStatus();
    const onInstalled = (event: Event) => {
      const detail = (event as CustomEvent<{ category?: string }>).detail;
      if (detail?.category === category) setOptionalPackInstalled(category, true);
    };
    window.addEventListener("sdex-pack-installed", onInstalled);
    return () => window.removeEventListener("sdex-pack-installed", onInstalled);
  }, [category]);
  return installed;
}

/** Loads every named brand font in the tree: @font-face from the brand's own woff2 files when the generator shipped them, else a Google Fonts link per family. Drops fonts the tree no longer uses. */
function useFontLinks(node: ForgeNode) {
  const families = useMemo(() => collectFonts(node), [node]);
  const companyPackInstalled = useOptionalPackInstalled("company");
  useEffect(() => {
    // Fonts are shared across every preview on the page (gallery shows dozens at once):
    // count users per family and only remove a font when no frame needs it anymore.
    families.forEach((f) => {
      fontRefs.set(f, (fontRefs.get(f) ?? 0) + 1);
      const exists = Array.from(document.head.querySelectorAll<HTMLElement>("[data-forge-font]")).some((el) => el.dataset.forgeFont === f);
      if (exists) return;
      const css = companyPackInstalled ? fontFaceCss(f) : "";
      if (css) {
        const style = document.createElement("style");
        style.textContent = css;
        style.dataset.forgeFont = f;
        document.head.appendChild(style);
      } else if ((!hasLocalFont(f) || companyPackInstalled) && onGoogleFonts(f)) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = googleFontsHref(f);
        link.dataset.forgeFont = f;
        document.head.appendChild(link);
      }
    });
    return () => {
      families.forEach((f) => {
        const left = (fontRefs.get(f) ?? 1) - 1;
        if (left <= 0) {
          fontRefs.delete(f);
          document.head.querySelectorAll<HTMLElement>("[data-forge-font]").forEach((el) => {
            if (el.dataset.forgeFont === f) el.remove();
          });
        } else fontRefs.set(f, left);
      });
    };
  }, [families, companyPackInstalled]);
}
import { canContain } from "@/lib/ast/ops";

export type Place = "before" | "inside" | "after";

/** Where in the target the pointer is: top/bottom edge means before/after, the middle means inside. */
export function placeFor(event: { clientY: number; currentTarget: Element }, canContainKids: boolean): Place {
  const r = event.currentTarget.getBoundingClientRect();
  const y = event.clientY - r.top;
  if (!canContainKids) return y < r.height / 2 ? "before" : "after";
  /**
   * The edge is a share of the height with a floor of 14px, capped at 70px and never more than a
   * third of the block. Without that last cap a short block had no middle at all: a 12px row put its
   * whole height inside the edge zone, so there was nowhere to drop into it.
   */
  const edge = Math.min(Math.max(r.height * 0.28, 14), 70, r.height / 3);
  if (y < edge) return "before";
  if (y > r.height - edge) return "after";
  return "inside";
}

export type PreviewHandlers = {
  selectedId: string | null;
  selectedIds?: string[];
  /** The block whose text session is open, if any. Only that block shows the in-canvas editor. */
  editingId?: string | null;
  onStartEdit?: (id: string) => void;
  onEditText?: (id: string, text: string) => void;
  onExitEdit?: (id: string) => void;
  onSelect: (id: string, additive?: boolean) => void;
  onNodeDragStart: (id: string) => void;
  onNodeDragOver: (id: string, shiftKey: boolean, place: Place, pointer: { x: number; y: number; left: number; width: number }) => void;
  onNodeDrop: (id: string, shiftKey: boolean, dataTransfer: DataTransfer, place: Place) => void;
  onDragEnd: () => void;
  /** The block that landed a moment ago, so it can say so without a toast in the way. */
  droppedId?: string | null;
};

type Runtime = {
  interactive: boolean;
  view: string;
  setView: (v: string) => void;
  flags: Record<string, string>;
  setFlag: (k: string, v: string) => void;
  drafts: Record<string, string>;
  setDraft: (k: string, v: string) => void;
  feeds: Record<string, string[]>;
  send: (feed: string) => void;
  cart: Cart;
  cartAdd: (spec: string) => void;
  cartBump: (name: string, d: number) => void;
  cartClear: () => void;
};
const RT = createContext<Runtime | null>(null);

function textOf(n: ForgeNode): string {
  return [n.props.text ?? "", n.props.placeholder ?? "", ...n.children.map(textOf)].join(" ").toLowerCase();
}
function visible(node: ForgeNode, rt: Runtime | null): boolean {
  if (!rt) return true;
  const p = node.props;
  if (p.view && p.view.split("|").indexOf(rt.view) < 0) return false;
  if (p.searchKey) {
    const q = (rt.drafts[p.searchKey] ?? "").trim().toLowerCase();
    if (q && !textOf(node).includes(q)) return false;
  }
  if (p.showIf) {
    return p.showIf.split("&").every((c) => {
      const neg = c.startsWith("!");
      const k = neg ? c.slice(1) : c;
      const [key, val] = k.split("=");
      const cur = key === "cart" ? (cartCount(rt.cart) > 0 ? "1" : rt.flags.cart ?? "") : rt.flags[key] ?? "";
      const ok = val === undefined ? cur !== "" : cur === val;
      return neg ? !ok : ok;
    });
  }
  return true;
}

function runActions(node: ForgeNode, rt: Runtime) {
  const p = node.props;
  if (p.go) rt.setView(p.go);
  if (p.toggle) rt.setFlag(p.toggle, rt.flags[p.toggle] ? "" : "1");
  if (p.set) {
    p.set.split(";").forEach((pair) => {
      const [k, v] = pair.split("=");
      rt.setFlag(k, v ?? "1");
    });
  }
  if (p.cartAdd) rt.cartAdd(p.cartAdd);
  if (p.cartClear) rt.cartClear();
  if (p.sendFeed) rt.send(p.sendFeed);
  if (p.fill) { const i = p.fill.indexOf("="); if (i > 0) rt.setDraft(p.fill.slice(0, i), p.fill.slice(i + 1)); }
}

function hasAction(node: ForgeNode) {
  const p = node.props;
  return !!(p.go || p.toggle || p.set || p.sendFeed || p.fill || p.cartAdd || p.cartClear);
}

/** Always-current handlers for event callbacks, so memoized nodes that skipped a render never call a stale closure. */
const HandlersRef = createContext<{ current: PreviewHandlers } | null>(null);

/**
 * Only the editor canvas tracks the drag. Thumbnails and other previews of the same tree stay
 * inert: they subscribe to nothing, so a drag never re-renders them.
 */
const DragTrack = createContext(false);
/** Which previews draw the editor's selection. Separate from drag, which is off in Try it mode. */
const SelectTrack = createContext(false);
const NO_SUBSCRIBE = () => () => {};

/**
 * A node re-renders only when its own tree changed. Selection is not compared here any more: a
 * block asks the selection store whether it is selected, so a click redraws the two blocks that
 * gained and lost the highlight instead of walking the tree to find out which ones were affected.
 */
function nodeViewEqual(
  a: { node: ForgeNode; handlers: PreviewHandlers; depth?: number },
  b: { node: ForgeNode; handlers: PreviewHandlers; depth?: number },
) {
  return a.node === b.node && a.depth === b.depth;
}

const NodeView = memo(NodeViewImpl, nodeViewEqual);

function fallbackEmojiGlyph(src: string): string {
  const codepoints = /^\/emoji\/([a-f0-9]+(?:-[a-f0-9]+)*)\.svg(?:[?#].*)?$/i.exec(src)?.[1];
  if (!codepoints) return "🙂";
  try {
    return String.fromCodePoint(...codepoints.split("-").map((part) => Number.parseInt(part, 16)));
  } catch {
    return "🙂";
  }
}

function OptionalEmojiImage({ common, src, alt, style }: { common: object; src: string; alt: string; style: CSSProperties }) {
  const charactersPackInstalled = useOptionalPackInstalled("characters");
  if (charactersPackInstalled) {
    return <img {...(common as object)} src={src} alt={alt} referrerPolicy="no-referrer" loading="lazy" decoding="async" style={style} />;
  }
  const size = typeof style.width === "number" ? `${style.width}px`
    : typeof style.width === "string" && /^\d+(?:\.\d+)?(?:px|em|rem)$/.test(style.width) ? style.width
      : typeof style.height === "number" ? `${style.height}px`
        : typeof style.height === "string" && /^\d+(?:\.\d+)?(?:px|em|rem)$/.test(style.height) ? style.height
          : "1.5em";
  return (
    <span
      {...(common as object)}
      role="img"
      aria-label={alt || "Emoji"}
      style={{ ...style, display: "inline-flex", alignItems: "center", justifyContent: "center", overflow: "hidden", fontFamily: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif', fontSize: size, lineHeight: 1 }}
    >
      {fallbackEmojiGlyph(src)}
    </span>
  );
}

function NodeViewImpl({ node, handlers: renderHandlers, depth = 0 }: { node: ForgeNode; handlers: PreviewHandlers; depth?: number }): ReactNode {
  countRender(`Node:${node.type}`);
  const hr = useContext(HandlersRef);
  const handlers = (hr ? new Proxy({} as PreviewHandlers, { get: (_t, k) => (k === "selectedId" || k === "selectedIds" ? renderHandlers[k as "selectedId"] : hr.current[k as keyof PreviewHandlers]) }) : renderHandlers);
  const def = ELEMENTS[node.type];
  const tag = node.type === "Heading" ? (/^h[1-6]$/.test(node.props.level ?? "") ? node.props.level : "h2") : def?.tag ?? "div";
  const Tag = tag as unknown as React.ElementType;
  let style = styleToCss(node.style);
  // The flag comes from the selection store, not from a list passed down the tree: this block
  // redraws when its own highlight changes and stays put when somebody else's does.
  const tracksSelection = useContext(SelectTrack);
  const isSelected = useIsSelected(node.id, tracksSelection);
  // The hovered block reads the drag store itself, so a dragOver re-renders this block and the
  // canvas overlay, not the editor shell around them.
  const tracksDrag = useContext(DragTrack);
  const subscribeDrag = tracksDrag ? dragStore.subscribe : NO_SUBSCRIBE;
  const liveDropId = useSyncExternalStore(subscribeDrag, dropNodeId, dropNodeId);
  const liveDropPlace = useSyncExternalStore(subscribeDrag, dropPlace, dropPlace);
  const liveDragId = useSyncExternalStore(subscribeDrag, dragNodeId, dragNodeId);
  const isDropTarget = tracksDrag && liveDropId === node.id;
  // The block in flight keeps a dashed ring, so a cross-project swap shows both halves before the drop.
  const isDragSource = tracksDrag && liveDragId === node.id;
  const rt = useContext(RT);
  const editingNodeId = useSyncExternalStore(editStore.subscribe, editStore.nodeId, editStore.nodeId);
  if (!visible(node, rt)) return null;
  const live = !!rt?.interactive;
  /**
   * A page section that is off screen is work for pixels nobody is looking at: its own layout, paint
   * and text are skipped until it comes near the viewport, and the placeholder height keeps the
   * scrollbar where it was. Only the page's own top-level sections, and never the interactive preview
   * where a click has to land on a real box: a nested block must always lay out with its parent.
   */
  if (depth === 1 && !live) style = { ...SECTION_PERF_STYLE, ...style };

  const hasText = ["Text", "Heading", "Button", "Badge"].includes(node.type);
  // The session is read from its own store, so this block redraws when it gains or loses one
  // without the memoized canvas above it having to re-render.
  const editing = hasText && editingNodeId === node.id && !live;

  const dragProps = {
    // Only the selected element can be dragged. A plain click or tap never starts a drag, so no drag ghost box and no selection flicker.
    draggable: node.type !== "Page" && !live && isSelected && !editing,
    onDragStart: (event: DragEvent<Element>) => {
      event.stopPropagation();
      event.dataTransfer.effectAllowed = "copyMove";
      event.dataTransfer.setData("application/x-forge-node", node.id);
      handlers.onNodeDragStart(node.id);
    },
    onDragEnd: () => handlers.onDragEnd(),
    onDragOver: (event: DragEvent<Element>) => {
      if (node.type === "Page") return;
      event.preventDefault();
      event.stopPropagation();
      dragStore.setAlt(event.altKey);
      const rect = event.currentTarget.getBoundingClientRect();
      handlers.onNodeDragOver(node.id, event.shiftKey, placeFor(event, canContain(node.type)), {
        x: event.clientX,
        y: event.clientY,
        left: rect.left,
        width: rect.width,
      });
    },
    onDrop: (event: DragEvent<Element>) => {
      if (node.type === "Page") return;
      event.preventDefault();
      event.stopPropagation();
      handlers.onNodeDrop(node.id, event.shiftKey, event.dataTransfer, placeFor(event, canContain(node.type)));
    },
  };

  const common = {
    "data-forge-id": node.id,
    "data-forge-type": node.type,
    // A section from another project carries its scope: its own rules are written against this
    // attribute, so they reach this subtree and nothing else on the canvas.
    "data-sdex-src": node.importedFrom ? sourceScopeId(node.importedFrom.projectId) : undefined,
    ...responsiveHooks(node),
    "data-selected": isSelected ? "true" : undefined,
    "data-drop": isDropTarget ? liveDropPlace ?? "inside" : undefined,
    "data-dragsource": isDragSource ? "true" : undefined,
    "data-dropped": handlers.droppedId === node.id ? "true" : undefined,
    onClick: (event: React.MouseEvent<Element>) => {
      // A click inside an open session moves the caret; it never re-selects and never closes it.
      if (editing) { event.stopPropagation(); return; }
      if (live && rt) {
        if (hasAction(node)) {
          event.stopPropagation();
          runActions(node, rt);
        }
        return;
      }
      event.stopPropagation();
      // Shift and ctrl/cmd both add to or remove from the selection, the same as in the layer tree.
      handlers.onSelect(node.id, event.shiftKey || event.metaKey || event.ctrlKey);
    },
    onDoubleClick: (event: React.MouseEvent<Element>) => {
      if (!hasText || live) return;
      event.stopPropagation();
      handlers.onStartEdit?.(node.id);
    },
    ...(live && hasAction(node) ? { style: { cursor: "pointer" } } : {}),
    ...dragProps,
  };

  if (node.type === "Input" && live && rt) {
    const feed = node.props.chat || node.props.search || node.props.bind || node.id;
    return (
      <Tag
        {...common}
        value={rt.drafts[feed] ?? ""}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => rt.setDraft(feed, e.target.value)}
        onKeyDown={(e: React.KeyboardEvent) => { if (e.key === "Enter" && node.props.chat) { rt.send(feed); if (node.props.goAfter) node.props.goAfter.split(";").forEach((x) => { if (x.includes("=")) { const [k, v] = x.split("="); rt.setFlag(k, v); } else rt.setView(x); }); } }}
        placeholder={node.props.placeholder ?? ""}
        aria-label={node.props.placeholder ?? "input"}
        style={{ ...style, outline: "none" }}
      />
    );
  }

  if (node.type === "Input") {
    return (
      <Tag
        {...common}
        readOnly
        tabIndex={-1}
        value={node.props.value ?? ""}
        placeholder={node.props.placeholder ?? ""}
        aria-label={node.props.placeholder ?? "input"}
        style={style}
      />
    );
  }

  if (node.type === "Image") {
    if (node.props.src) {
      const src = safeImageSrc(node.props.src);
      const imageStyle = { ...style, objectFit: ((style as Record<string, unknown>).objectFit as "cover" | "contain" | undefined) || "cover" };
      if (src.startsWith("/emoji/")) {
        return <OptionalEmojiImage common={common as object} src={src} alt={node.props.alt ?? "Emoji"} style={imageStyle} />;
      }
      if (src) return <img {...(common as object)} src={src} alt={node.props.alt ?? "Image"} referrerPolicy="no-referrer" loading="lazy" decoding="async" style={imageStyle} />;
    }
    return (
      <Tag {...common} role="img" aria-label={node.props.alt ?? "Image"} style={style}>

      </Tag>
    );
  }

  if (node.type === "Character") {
    return (
      <div {...(common as object)} role="img" aria-label={`${node.name}. 3D character, drag to rotate.`} style={{ ...style, minHeight: 120 }}>
        <LazyMascot props={node.props} />
      </div>
    );
  }

  if (node.type === "Icon") {
    const icon = ICON_MAP[node.props.name] ?? ICON_MAP.star;
    return (
      <svg
        {...common}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={style}
        dangerouslySetInnerHTML={{ __html: icon.inner }}
      />
    );
  }

  if (node.type === "Divider") {
    return <Tag {...common} style={style} />;
  }

  const rendered = node.children.map((child) => <NodeView key={child.id} node={child} handlers={handlers} depth={depth + 1} />);
  /**
   * A section from another project can be mounted in its own shadow root. Off by default: see
   * ShadowSection for the four things the canvas cannot do across a shadow boundary. The scoped
   * `@layer` path does not need any of them.
   */
  const children =
    SHADOW_SECTIONS && node.importedFrom && depth === 1
      ? [<ShadowSection key="shadow" projectId={node.importedFrom.projectId} css={node.importedFrom.css}>{rendered}</ShadowSection>]
      : rendered;
  if (rt && node.props.feed) {
    (rt.feeds[node.props.feed] ?? []).forEach((raw, i) => {
      const bot = raw.startsWith("\u0001");
      const m = bot ? raw.slice(1) : raw;
      children.push(
        <div key={`m${i}`} style={{ alignSelf: bot ? "flex-start" : "flex-end", maxWidth: "70%", padding: "10px 16px", borderRadius: "18px", background: bot ? "var(--bg-panel)" : node.props.bubbleBg || "#2b2b2b", color: node.props.bubbleFg || "var(--text-primary)", fontSize: "15px", lineHeight: 1.45, margin: "6px 0", whiteSpace: "pre-wrap" }}>{m}</div>,
      );
    });
  }

  const liveCart = !!(rt && rt.interactive);
  if (liveCart && rt && node.props.cartList) {
    const ink = node.props.cartInk || "var(--bg-canvas)", line = node.props.cartLine || "#ddd", acc = node.props.cartAccent || "var(--bg-canvas)";
    const btn = { width: 26, height: 26, borderRadius: 13, border: `1px solid ${line}`, background: "transparent", color: ink, cursor: "pointer", lineHeight: "22px" } as const;
    return (
      <Tag {...common} style={style}>
        {Object.entries(rt.cart).map(([name, l]) => (
          <div key={name} data-cart-line style={{ display: "flex", alignItems: "center", gap: 14, padding: 14, borderRadius: 12, border: `1px solid ${line}`, color: ink }}>
            {l.img ? <img src={safeImageSrc(l.img)} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" style={{ width: 52, height: 52, borderRadius: 8, objectFit: "cover" }} /> : null}
            <div style={{ flex: 1, fontWeight: 700, fontSize: 15 }}>{name}</div>
            <button type="button" aria-label="Less" data-cart-dec style={btn} onClick={(e) => { e.stopPropagation(); rt.cartBump(name, -1); }}>-</button>
            <span style={{ minWidth: 18, textAlign: "center" }}>{l.q}</span>
            <button type="button" aria-label="More" data-cart-inc style={btn} onClick={(e) => { e.stopPropagation(); rt.cartBump(name, 1); }}>+</button>
            <div style={{ minWidth: 70, textAlign: "right", fontWeight: 700, color: acc }}>{l.has ? fmtMoney(l.p * l.q, l.pre, l.suf) : null}</div>
          </div>
        ))}
      </Tag>
    );
  }
  if (node.props.cartList) {
    return <Tag {...common} style={style}><span style={{ opacity: 0.6, fontSize: 13, padding: 8 }}>Items added to the cart appear here.</span></Tag>;
  }
  const liveText = liveCart && rt ? (node.props.cartCount ? String(cartCount(rt.cart)) : node.props.cartTotal ? (cartCount(rt.cart) ? cartTotal(rt.cart) : "0.00") : null) : null;
  // A session replaces the block's own element with a neutral container: a caret cannot live inside
  // a <p> or a <button>, and the block's style already carries how it should look.
  const EditingTag = (editing ? "div" : Tag) as React.ElementType;
  // A block that was sized for one line has to grow while it is being written in, or the words
  // spill out of their own box. Only the height is relaxed, and only for the session.
  const editingStyle = editing
    ? { ...(style as Record<string, unknown>), height: "auto", minHeight: (style as Record<string, unknown>).height }
    : style;
  return (
    <EditingTag {...common} type={!editing && node.type === "Button" ? "button" : undefined} style={editingStyle} data-editing={editing ? "true" : undefined}>
      {children}
      {editing ? (
        <TextEditor
          key={node.id}
          text={node.props.text ?? ""}
          placeholder="Type to write"
          onText={(value) => handlers.onEditText?.(node.id, value)}
          onExit={() => handlers.onExitEdit?.(node.id)}
        />
      ) : hasText ? liveText ?? node.props.text ?? "" : null}
    </EditingTag>
  );
}

/**
 * The stylesheets the imported sections on this canvas brought with them: one `@layer` per source
 * project, every selector inside it confined to that section. Two sites can then carry the same class
 * names without one of them winning, and the site they sit in keeps the last word.
 */
function ImportedStyles({ node }: { node: ForgeNode }) {
  const sheets = useMemo(() => importedStyleSheets(node), [node]);
  if (!sheets.length) return null;
  return (
    <>
      {sheets.map((sheet) => (
        <style
          key={sheet.projectId}
          data-sdex-src-style={sourceScopeId(sheet.projectId)}
          dangerouslySetInnerHTML={{ __html: sheet.css }}
        />
      ))}
    </>
  );
}

function collectViews(node: ForgeNode, out: Set<string>) {
  if (node.props.view) node.props.view.split("|").forEach((v) => out.add(v));
  node.children.forEach((c) => collectViews(c, out));
}

function PreviewFrameInner({
  node,
  handlers,
  zoom = 1,
  maxWidth,
  interactive = false,
  showViews = false,
  trackDrag = false,
  trackSelection = false,
}: {
  node: ForgeNode;
  handlers: PreviewHandlers;
  zoom?: number;
  maxWidth?: string;
  interactive?: boolean;
  showViews?: boolean;
  trackDrag?: boolean;
  /** The editor canvas: blocks draw the selection and follow it without the tree re-rendering. */
  trackSelection?: boolean;
}) {
  const views = useMemo(() => { const o = new Set<string>(); collectViews(node, o); return Array.from(o); }, [node]);
  const canvasRef = useRef<HTMLDivElement>(null);
  /**
   * A section that scrolls out of view is skipped by the browser (content-visibility: auto), but the
   * work inside it is not: an animation keeps its timeline running for pixels nobody can see. Chromium
   * reports that transition, and this marks the section so the stylesheet can stop it. When it comes
   * back the state flips back and it resumes.
   */
  useEffect(() => {
    const host = canvasRef.current;
    if (!host) return;
    const onState = (event: Event) => {
      const target = composedTarget(event);
      if (!target || !(target instanceof HTMLElement)) return;
      // ContentVisibilityAutoStateChangeEvent exposes `skipped` directly. Reading a
      // custom `data.currentState` leaves it undefined in Chromium, marking every
      // section asleep forever and disabling pointer input on the visible canvas.
      const skipped = (event as Event & { skipped?: boolean }).skipped === true;
      target.toggleAttribute("data-asleep", skipped);
    };
    host.addEventListener("contentvisibilityautostatechange", onState as EventListener, true);
    return () => host.removeEventListener("contentvisibilityautostatechange", onState as EventListener, true);
  }, []);
  useFontLinks(node);
  const first = node.props.view0 || views[0] || "";
  const [view, setViewRaw] = useState(first);
  const [flags, setFlags] = useState<Record<string, string>>(() => Object.fromEntries((node.props.init ?? "").split(";").filter(Boolean).map((kv) => { const [k, v] = kv.split("="); return [k, v ?? "1"]; })));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [feeds, setFeeds] = useState<Record<string, string[]>>({});
  const [cart, setCart] = useState<Cart>({});
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const rt: Runtime = useMemo(() => ({
    cart,
    cartAdd: (spec) => setCart((c) => addLine(c, spec)),
    cartBump: (name, d) => setCart((c) => bumpLine(c, name, d)),
    cartClear: () => setCart({}),
    interactive,
    view: views.includes(view) || !views.length ? view : first,
    setView: (v) => setViewRaw(v),
    flags,
    setFlag: (k, v) => setFlags((f) => ({ ...f, [k]: v })),
    drafts,
    setDraft: (k, v) => setDrafts((d) => ({ ...d, [k]: v })),
    feeds,
    send: (feed) => {
      const text = (drafts[feed] ?? "").trim();
      if (!text) return;
      setFeeds((f) => ({ ...f, [feed]: [...(f[feed] ?? []), text] }));
      setDrafts((d) => ({ ...d, [feed]: "" }));
      const replies = ["Got it.", "Noted, thanks.", "Sure. I have that: \"" + text.slice(0, 40) + "\"."];
      window.setTimeout(() => setFeeds((f) => ({ ...f, [feed]: [...(f[feed] ?? []), "\u0001" + replies[text.length % replies.length]] })), 650);
    },
  }), [cart, interactive, view, views, first, flags, drafts, feeds]);
  return (
    <div className="forge-keep forge-exact relative h-full w-full">
      {showViews && views.length > 1 && !interactive ? (
        <div className="absolute bottom-2 right-3 z-10 opacity-80 hover:opacity-100 flex gap-1 rounded-md border border-[color:var(--bg-4)] bg-[var(--bg-panel)]/90 p-1 text-[length:var(--text-xs)] text-[#aaa]" onClick={(e) => e.stopPropagation()}>
          {views.map((v) => (
            <button type="button" key={v} onClick={() => setViewRaw(v)} className={`rounded px-1.5 py-0.5 ${rt.view === v ? "bg-[var(--bg-4)] text-white" : ""}`}>{v}</button>
          ))}
        </div>
      ) : null}
      <HandlersRef.Provider value={handlersRef}><DragTrack.Provider value={trackDrag}><SelectTrack.Provider value={trackSelection}><RT.Provider value={rt}>
        <div
          ref={canvasRef}
          tabIndex={0} aria-label="Canvas preview" className="forge-canvas-root h-full w-full overflow-auto bg-[var(--bg-2)]"
          style={{ zoom, maxWidth, margin: "0 auto" }}
          onClick={() => !interactive && handlers.onSelect(node.id)}
        >
          {!interactive && <ImportedStyles node={node} />}
          <NodeView node={node} handlers={handlers} depth={0} />
        </div>
      </RT.Provider></SelectTrack.Provider></DragTrack.Provider></HandlersRef.Provider>
    </div>
  );
}

/** One bad tree must not take the whole editor down: render errors stay inside the frame. */
class PreviewErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  constructor(props: { children: ReactNode }) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error("preview render failed", error); }
  render() {
    if (this.state.failed) return <div style={{ padding: 24, fontSize: 13, color: "var(--fg-3)" }}>This preview could not be drawn. Edit or remove the last element you changed.</div>;
    return this.props.children;
  }
}

type PreviewFrameProps = {
  node: ForgeNode;
  handlers: PreviewHandlers;
  zoom?: number;
  maxWidth?: string;
  interactive?: boolean;
  showViews?: boolean;
  trackDrag?: boolean;
  trackSelection?: boolean;
};

/**
 * The frame redraws when the tree it is given changes, or when one of its own switches does. The
 * handler bundle is stable in identity (useLiveFactory), so an editor re-render for something that is
 * not this document - a panel opening, a chat delta, the direction switching - no longer walks the
 * canvas at all. Selection and drag never needed a re-render here: each node asks its own store.
 */
function PreviewFrameBase({ node, handlers, zoom, maxWidth, interactive, showViews, trackDrag, trackSelection }: PreviewFrameProps) {
  return (
    <PreviewErrorBoundary>
      <PreviewFrameInner
        node={node}
        handlers={handlers}
        {...(zoom === undefined ? {} : { zoom })}
        {...(maxWidth === undefined ? {} : { maxWidth })}
        {...(interactive === undefined ? {} : { interactive })}
        {...(showViews === undefined ? {} : { showViews })}
        {...(trackDrag === undefined ? {} : { trackDrag })}
        {...(trackSelection === undefined ? {} : { trackSelection })}
      />
    </PreviewErrorBoundary>
  );
}

export const PreviewFrame = memo(PreviewFrameBase);
