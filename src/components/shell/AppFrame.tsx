"use client";

import { useEffect, useState } from "react";
import {
  FluentProvider, webDarkTheme, webLightTheme, Menu, MenuTrigger, MenuPopover, MenuList, MenuItem,
  MenuDivider, MenuItemLink,
} from "@fluentui/react-components";

/**
 * The window around the editor: one 46px bar across the top and a thin status strip at the bottom.
 *
 * The bar is the frame's, not the editor's: the mark and the window buttons belong to the window, and
 * everything between them is a slot the editor fills (its project chip and insert tools on the left,
 * the breadcrumb in the middle, the account and publish controls on the right). Keeping the slots
 * means the editor still works on its own, and a different editor could fill the same bar.
 */

const FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif';
const TOP_H = 48;
const STATUS_H = 24;

const DRAG = { WebkitAppRegion: "drag" } as React.CSSProperties;
const NO_DRAG = { WebkitAppRegion: "no-drag" } as React.CSSProperties;

function press(key: string, opts: { shift?: boolean } = {}) {
  window.dispatchEvent(new KeyboardEvent("keydown", { key, ctrlKey: true, shiftKey: !!opts.shift, bubbles: true, cancelable: true }));
}

/** The mark opens the menu bar the old frame carried in full. Nothing is lost, it just folds away. */
function AppMenu() {
  const item = (label: string, shortcut: string, run: () => void) => (
    <MenuItem key={label} secondaryContent={shortcut} onClick={run}>{label}</MenuItem>
  );
  return (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <button
          type="button"
          data-testid="app-menu"
          aria-label="Application menu"
          title="Menu"
          className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-[7px] border border-white/12 bg-[linear-gradient(150deg,var(--c-sky-3),var(--c-sky-2))] shadow-[inset_0_1px_0_rgba(255,255,255,.14),0_1px_2px_rgba(0,0,0,.6)] transition-colors hover:brightness-110"
        >
          <svg width="14" height="14" viewBox="0 0 200 200" aria-hidden="true">
            <path d="M150 40 L62 160" stroke="#c9cdd8" strokeWidth="26" strokeLinecap="butt" fill="none" transform="translate(7 5)" opacity=".55" />
            <path d="M50 36 L140 160" stroke="#ffffff" strokeWidth="22" strokeLinecap="butt" fill="none" />
          </svg>
        </button>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {item("Save", "Ctrl+S", () => press("s"))}
          {item("Duplicate selection", "Ctrl+D", () => press("d"))}
          <MenuDivider />
          {item("Undo", "Ctrl+Z", () => press("z"))}
          {item("Redo", "Ctrl+Shift+Z", () => press("z", { shift: true }))}
          {item("Group selection", "Ctrl+G", () => press("g"))}
          <MenuItem key="delete" secondaryContent="Del" onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }))}>Delete selection</MenuItem>
          <MenuDivider />
          <MenuItem key="zoom" onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "0", ctrlKey: true, bubbles: true }))}>Reset zoom</MenuItem>
          <MenuItemLink key="guide" href="/guide" target="_blank">Guide</MenuItemLink>
          <MenuItemLink key="docs" href="/docs" target="_blank">Agent documentation</MenuItemLink>
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}

export function AppFrame({ children }: { children: React.ReactNode; name?: string }) {
  const [desktop, setDesktop] = useState(false);
  const [light, setLight] = useState(false);
  const [centerTitleVisible, setCenterTitleVisible] = useState(false);
  useEffect(() => {
    setDesktop(typeof (window as unknown as { forgeDesktop?: unknown }).forgeDesktop !== "undefined");
    const read = () => setLight(document.documentElement.dataset.theme === "light");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('[data-testid="titlebar"]');
    const left = document.getElementById("frame-title");
    const center = document.getElementById("frame-center");
    const right = document.getElementById("frame-actions");
    if (!header || !left || !center || !right) return;

    let frame = 0;
    const measure = () => {
      frame = 0;
      const label = center.querySelector<HTMLElement>('[data-testid="title-page"]');
      const labelRect = label?.getBoundingClientRect();
      const leftRect = left.getBoundingClientRect();
      const rightRect = right.getBoundingClientRect();
      const gap = 8;
      const fits = Boolean(
        labelRect &&
          labelRect.width > 0 &&
          labelRect.left >= leftRect.right + gap &&
          labelRect.right <= rightRect.left - gap,
      );
      setCenterTitleVisible((current) => (current === fits ? current : fits));
    };
    const scheduleMeasure = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measure);
    };

    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleMeasure);
    [header, left, center, right].forEach((element) => resizeObserver?.observe(element));
    const mutationObserver = new MutationObserver(scheduleMeasure);
    mutationObserver.observe(center, { childList: true, characterData: true, subtree: true });
    window.addEventListener("resize", scheduleMeasure);
    scheduleMeasure();

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, []);

  return (
    <FluentProvider
      theme={light ? webLightTheme : webDarkTheme}
      style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", fontFamily: FONT, background: "#0a0a0a", color: "var(--fg-1)" }}
    >
      {/* Top bar. On Windows the system buttons sit in the right 138px (titleBarOverlay), so that stays empty. */}
      <div
        style={{ ...DRAG, height: TOP_H, paddingRight: desktop ? 138 : 10, background: "var(--c-sky-0)", borderBottom: "1px solid rgba(255,255,255,.07)" }}
        className="relative z-[100] flex flex-none select-none items-center gap-2 pl-2.5"
        data-testid="titlebar"
      >
        <AppMenu />
        <span className="hidden flex-none select-none text-[13px] font-semibold leading-none tracking-[-0.01em] text-[#f3f5f9] sm:inline" aria-hidden>SDEX<span className="ml-1 font-normal text-[#8b94a3]">Studio</span></span>
        <span aria-hidden className="mx-1 hidden h-[16px] w-px flex-none bg-white/10 sm:block" />
        {/* Editor: project chip, insert tools. */}
        <div id="frame-title" style={NO_DRAG} className="flex min-w-0 items-center gap-1.5" />
        {/* Home: the four sections, so the screen has one line of chrome, not two. */}
        <div id="frame-tabs" style={NO_DRAG} className="flex min-w-0 items-center gap-1.5" />
        {/* Editor: the quiet "project · page" breadcrumb, centred in the bar. */}
        <div id="frame-center" style={{ ...NO_DRAG, visibility: centerTitleVisible ? "visible" : "hidden" }} aria-hidden={!centerTitleVisible} className="pointer-events-none absolute left-1/2 top-0 flex h-full -translate-x-1/2 items-center" />
        {/* Editor: account chips, play, the secondary action and the solid one. */}
        <div id="frame-actions" style={NO_DRAG} className="ml-auto flex items-center gap-2" />
      </div>

      {/* The editor fills the space between. transform makes its fixed overlays stay inside this box. */}
      <div className="relative min-h-0 flex-1 overflow-hidden" style={{ transform: "translateZ(0)" }} data-app-body>
        {children}
      </div>

      {/* Status strip. It has no Framer equivalent, but save state, autosave, device and versions live
          here and the editor's own tests read them, so it stays and stays quiet. */}
      <div
        style={{ height: STATUS_H, background: "var(--c-sky-0)", borderTop: "1px solid rgba(255,255,255,.05)" }}
        className="flex flex-none select-none items-center px-2.5 text-[11px] text-[#6a7280]"
        data-testid="statusbar"
      >
        <div id="frame-status" className="flex min-w-0 flex-1 items-center gap-3 empty:before:content-['Ready._Everything_stays_on_this_machine']" />
      </div>
    </FluentProvider>
  );
}
