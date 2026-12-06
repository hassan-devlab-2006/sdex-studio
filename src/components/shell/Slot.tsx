"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Renders its children inside a bar owned by the window frame (title bar or status bar), found by
 * id. If the frame is not there (a phone browser, a test page) it renders them in place, so the
 * editor still works on its own.
 */
export function Slot({ id, children, fallback }: { id: string; children: React.ReactNode; fallback: (kids: React.ReactNode) => React.ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => { setTarget(document.getElementById(id)); }, [id]);
  return target ? createPortal(children, target) : <>{fallback(children)}</>;
}
