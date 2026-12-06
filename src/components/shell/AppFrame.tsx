"use client";

import { useEffect, useState } from "react";
import {
  FluentProvider, webDarkTheme, webLightTheme, Menu, MenuTrigger, MenuPopover, MenuList, MenuItem, MenuDivider,
  MenuItemLink, Button,
} from "@fluentui/react-components";

/**
 * The window around the editor: a Windows title bar (app name, menu bar, command search, the system
 * window buttons on the right) and a status bar. Fluent UI v9 draws the menus and buttons; the rest
 * is layout. The editor itself is untouched and fills the space between.
 *
 * Menu items send the same shortcuts the editor already listens for, so File > Save is Ctrl+S.
 */

const FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif';
const TITLE_H = 32;
const STATUS_H = 32;

function press(key: string, opts: { shift?: boolean } = {}) {
  window.dispatchEvent(new KeyboardEvent("keydown", { key, ctrlKey: true, shiftKey: !!opts.shift, bubbles: true, cancelable: true }));
}

const DRAG = { WebkitAppRegion: "drag" } as React.CSSProperties;
const NO_DRAG = { WebkitAppRegion: "no-drag" } as React.CSSProperties;

function MenuBar() {
  const item = (label: string, shortcut: string, run: () => void) => (
    <MenuItem secondaryContent={shortcut} onClick={run}>{label}</MenuItem>
  );
  const top = (label: string, children: React.ReactNode) => (
    <Menu>
      <MenuTrigger disableButtonEnhancement>
        <Button appearance="subtle" size="small" style={{ minWidth: 0, height: 26, padding: "0 10px", fontWeight: 400, fontSize: 12 }}>{label}</Button>
      </MenuTrigger>
      <MenuPopover><MenuList>{children}</MenuList></MenuPopover>
    </Menu>
  );
  return (
    <div style={NO_DRAG} className="flex items-center">
      {top("File", <>
        {item("Save", "Ctrl+S", () => press("s"))}
        <MenuDivider />
        {item("Duplicate selection", "Ctrl+D", () => press("d"))}
      </>)}
      {top("Edit", <>
        {item("Undo", "Ctrl+Z", () => press("z"))}
        {item("Redo", "Ctrl+Shift+Z", () => press("z", { shift: true }))}
        <MenuDivider />
        {item("Group selection", "Ctrl+G", () => press("g"))}
        <MenuItem secondaryContent="Del" onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }))}>Delete selection</MenuItem>
      </>)}
      {top("View", <>
        <MenuItem onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "0", ctrlKey: true, bubbles: true }))}>Reset zoom</MenuItem>
      </>)}
      {top("Help", <>
        <MenuItemLink href="/guide" target="_blank">Guide</MenuItemLink>
        <MenuItemLink href="/docs" target="_blank">Agent documentation</MenuItemLink>
      </>)}
    </div>
  );
}

function Mark() {
  return <span aria-hidden className="flex h-[18px] w-[18px] items-center justify-center rounded-[4px] bg-[#e8ebf1] text-[11px] font-bold leading-none text-[#0c0f14]">S</span>;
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
      style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", fontFamily: FONT, background: "var(--bg-0)", color: "var(--fg-1)" }}
    >
      {/* Title bar. On Windows the system buttons sit in the right 138px (titleBarOverlay), so that stays empty. */}
      <div
        style={{ ...DRAG, height: TITLE_H, paddingRight: desktop ? 138 : 8, background: "var(--bg-1)", borderBottom: "1px solid var(--border)" }}
        className="relative z-[100] flex flex-none select-none items-center gap-2 pl-3"
        data-testid="titlebar"
      >
        <Mark />
        <span className="text-[12px] text-[color:var(--fg-2)]">SDEX Studio</span>
        <div className="ml-1"><MenuBar /></div>
        {/* The editor puts its project name, Import, Agent and Export here. */}
        <div id="frame-title" style={NO_DRAG} className="flex min-w-0 flex-1 items-center gap-2 pl-3" />
      </div>

      {/* The editor fills the space between. transform makes its fixed overlays stay inside this box. */}
      <div className="relative min-h-0 flex-1 overflow-hidden" style={{ transform: "translateZ(0)" }} data-app-body>
        {children}
      </div>

      {/* Status bar. */}
      <div
        style={{ height: STATUS_H, background: "var(--bg-1)", borderTop: "1px solid var(--border)" }}
        className="flex flex-none select-none items-center px-3 text-[11px] text-[color:var(--fg-3)]"
        data-testid="statusbar"
      >
        {/* The editor puts save state, autosave, device, zoom, Versions and Preview here. */}
        <div id="frame-status" className="flex min-w-0 flex-1 items-center gap-3 empty:before:content-['Ready._Everything_stays_on_this_machine']" />
      </div>
    </FluentProvider>
  );
}
