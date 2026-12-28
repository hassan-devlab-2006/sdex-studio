"use client";

/**
 * Which way the shell reads.
 *
 * The canvas is the person's design and keeps its own direction; this is only the app around it -
 * the rails, the panels, the inspector - so someone writing Arabic can work with the chrome on the
 * side they expect without the page they are building flipping with it.
 *
 * Every rule that changes is a logical one (start-, end-, border-s, border-e) or an explicit rtl:
 * variant, so nothing here needs a second stylesheet.
 */

import { useEffect, useState } from "react";

export type Direction = "ltr" | "rtl";

const KEY = "sdex.dir";
const EVENT = "forge:direction";

export function direction(): Direction {
  if (typeof window === "undefined") return "ltr";
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored === "rtl" || stored === "ltr") return stored;
  } catch {
    /* private mode: the default below is what the app uses */
  }
  return document.documentElement.dir === "rtl" ? "rtl" : "ltr";
}

export function setDirection(next: Direction): void {
  try {
    window.localStorage.setItem(KEY, next);
  } catch {
    /* private mode: it holds for this session only */
  }
  document.documentElement.dir = next;
  window.dispatchEvent(new CustomEvent<Direction>(EVENT, { detail: next }));
}

/** The direction as React state, so the shell re-renders when it changes. */
export function useDirection(): [Direction, (next: Direction) => void] {
  const [dir, setDir] = useState<Direction>("ltr");
  useEffect(() => {
    setDir(direction());
    const on = (event: Event) => setDir((event as CustomEvent<Direction>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return [dir, setDirection];
}
