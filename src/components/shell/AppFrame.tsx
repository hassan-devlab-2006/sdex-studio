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
const TOP_H = 46;
const STATUS_H = 26;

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
          className="flex h-[24px] w-[24px] flex-none items-center justify-center rounded-[6px] bg-[#f2f2f4] text-[11px] font-bold leading-none text-[#0a0a0a] hover:bg-white"
        >S</button>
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
  useEffect(() => {
    setDesktop(typeof (window as unknown as { forgeDesktop?: unknown }).forgeDesktop !== "undefined");
    const read = () => setLight(document.documentElement.dataset.theme === "light");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);

  return (
    <FluentProvider
      theme={light ? webLightTheme : webDarkTheme}
      style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", fontFamily: FONT, background: "#0a0a0a", color: "var(--fg-1)" }}
    >
      {/* Top bar. On Windows the system buttons sit in the right 138px (titleBarOverlay), so that stays empty. */}
      <div
        style={{ ...DRAG, height: TOP_H, paddingRight: desktop ? 138 : 10, background: "#0a0a0a", borderBottom: "1px solid #222" }}
        className="relative z-[100] flex flex-none select-none items-center gap-2 pl-2.5"
        data-testid="titlebar"
      >
        <AppMenu />
        {/* Editor: project chip, insert tools. */}
        <div id="frame-title" style={NO_DRAG} className="flex min-w-0 items-center gap-1.5" />
        {/* Editor: the quiet "project · page" breadcrumb, centred in the bar. */}
        <div id="frame-center" style={NO_DRAG} className="pointer-events-none absolute left-1/2 top-0 flex h-full -translate-x-1/2 items-center" />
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
        style={{ height: STATUS_H, background: "#0a0a0a", borderTop: "1px solid #1c1c1c" }}
        className="flex flex-none select-none items-center px-2.5 text-[11px] text-[color:var(--fg-3)]"
        data-testid="statusbar"
      >
        <div id="frame-status" className="flex min-w-0 flex-1 items-center gap-3 empty:before:content-['Ready._Everything_stays_on_this_machine']" />
      </div>
    </FluentProvider>
  );
}
