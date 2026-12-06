"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ForgeNode } from "@/lib/ast/types";
import { loadTemplateBuild } from "@/lib/ast/templates/loaders";
import { PreviewFrame, type PreviewHandlers } from "../Preview";

/**
 * The three primitives every card on the home screen is built from: a lazy gate so a feed of a
 * hundred cards stays light, a fixed-scale render of a real page, and a template render that loads
 * its build on demand.
 */

const NOOP: PreviewHandlers = { selectedId: null, onSelect: () => {}, onNodeDragStart: () => {}, onNodeDragOver: () => {}, onNodeDrop: () => {}, onDragEnd: () => {} };

/** Renders its child only once it scrolls near the screen. */
export function Lazy({ children, h }: { children: () => React.ReactNode; h: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} style={{ height: h }} className="w-full overflow-hidden">{on ? children() : null}</div>;
}

/**
 * Measures its own width and hands it to the child, so a card can render a real page at exactly the
 * width it is drawn at instead of a fixed size that overflows on a phone.
 */
export function Fit({ ratio = 0.62, children }: { ratio?: number; children: (w: number, h: number) => React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver((es) => setW(Math.round(es[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className="w-full">{w > 0 ? children(w, Math.round(w * ratio)) : null}</div>;
}

export function Frame({ node, width, height, scale, fade = true }: { node: ForgeNode; width: number; height: number; scale: number; fade?: boolean }) {
  // One fixed, legible scale for every card. The page keeps its own width and is anchored at its
  // top-left corner, so the crop always starts at the page's left edge and only the right can be cut.
  const box = useMemo<ForgeNode>(
    () => ({ ...node, style: { ...node.style, flex: "none", margin: "0", alignSelf: "flex-start" } }),
    [node],
  );
  return (
    <div className="pointer-events-none relative overflow-hidden" style={{ width, height }}>
      <div style={{ width: width / scale, height: height / scale, overflow: "hidden", transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <div style={{ width: "max-content", minWidth: width / scale, minHeight: height / scale }}>
          <PreviewFrame node={box} handlers={NOOP} />
        </div>
      </div>
      {fade && <div className="pointer-events-none absolute inset-x-0 bottom-0" style={{ height: 26, background: "linear-gradient(to bottom, rgba(16,19,26,0), rgba(16,19,26,.92))" }} />}
    </div>
  );
}

export function TemplateThumb({ id, width, height, scale, fade = true }: { id: string; width: number; height: number; scale: number; fade?: boolean }) {
  const [node, setNode] = useState<ForgeNode | null>(null);
  useEffect(() => {
    let live = true;
    void loadTemplateBuild(id).then((b) => { if (live && b) setNode(b()); });
    return () => { live = false; };
  }, [id]);
  if (!node) return <div style={{ width, height }} className="animate-pulse bg-[var(--bg-3)]" />;
  return <Frame node={node} width={width} height={height} scale={scale} fade={fade} />;
}

/** A template card that fills whatever width it is given. */
export function TemplateTile({ id, ratio = 0.66, fade = true }: { id: string; ratio?: number; fade?: boolean }) {
  return (
    <Fit ratio={ratio}>
      {(w, h) => <TemplateThumb id={id} width={w} height={h} scale={Math.max(0.18, w / 1000)} fade={fade} />}
    </Fit>
  );
}
