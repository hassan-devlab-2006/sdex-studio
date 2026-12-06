"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { Tooltip } from "../ui/primitives";

/**
 * The one way the templates arrive.
 *
 * The app does not ship the catalogue: 249 templates and their photos are too much to carry, and the
 * ones a person never opens are dead weight in the installer. So this is a button that fetches the
 * whole pack in one go, no category picker, and says what it is doing while it does it. The server
 * keeps the parts it already has, so a dropped line resumes instead of starting over, and the pack is
 * checked against its manifest before anything is unpacked.
 *
 * Every number shown comes from the manifest the server read. There is no estimate here.
 */

type PackStatus = {
  installed: boolean;
  version: number | null;
  templates: number;
  images: number;
  bytes: number;
  running: boolean;
  phase: "idle" | "manifest" | "parts" | "joining" | "unpacking" | "done" | "failed";
  part: number;
  parts: number;
  bytesDone: number;
  bytesTotal: number;
  error: string | null;
};

const megabytes = (bytes: number) => `${Math.round(bytes / 1_000_000)} MB`;

function progressText(s: PackStatus): string {
  if (s.phase === "manifest") return "Templates: starting";
  if (s.phase === "parts" && s.parts > 0) {
    const pct = s.bytesTotal > 0 ? Math.floor((s.bytesDone / s.bytesTotal) * 100) : 0;
    return `Templates ${s.part}/${s.parts} · ${pct}%`;
  }
  if (s.phase === "joining") return "Templates: checking";
  if (s.phase === "unpacking") return "Templates: unpacking";
  return "Templates";
}

export function PackButton({ onInstalled }: { onInstalled?: () => void }) {
  const [status, setStatus] = useState<PackStatus | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasInstalled = useRef(false);

  const read = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/pack", { cache: "no-store" });
      if (!res.ok) return null;
      const next = (await res.json()) as PackStatus;
      setStatus(next);
      if (next.installed && !wasInstalled.current) {
        wasInstalled.current = true;
        window.dispatchEvent(new CustomEvent("sdex-pack-installed"));
        onInstalled?.();
      }
      return next;
    } catch {
      return null;
    }
  }, [onInstalled]);

  useEffect(() => {
    let live = true;
    const tick = async () => {
      const next = await read();
      if (!live) return;
      // A run in progress is watched; an idle state is not polled, so the button costs nothing.
      if (next?.running) timer.current = setTimeout(tick, 1000);
    };
    void tick();
    return () => {
      live = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [read]);

  const start = useCallback(async () => {
    setStatus((s) => (s ? { ...s, running: true, phase: "manifest", error: null } : s));
    try {
      const res = await fetch("/api/v1/pack", { method: "POST" });
      const next = (await res.json()) as PackStatus;
      setStatus(next);
      if (timer.current) clearTimeout(timer.current);
      const tick = async () => {
        const s = await read();
        if (s?.running) timer.current = setTimeout(tick, 1000);
      };
      timer.current = setTimeout(tick, 800);
    } catch {
      setStatus((s) => (s ? { ...s, running: false, phase: "failed", error: "the app could not reach its own server" } : s));
    }
  }, [read]);

  if (!status || status.installed) return null;

  const failed = status.phase === "failed";
  const label = failed ? "Templates: retry" : progressText(status);
  const title = failed
    ? `The template download stopped: ${status.error ?? "unknown reason"}. Press to try again; what already arrived is kept.`
    : status.running
      ? `${status.bytesDone.toLocaleString()} of ${status.bytesTotal.toLocaleString()} bytes, ${status.part} of ${status.parts} parts`
      : `Download the template pack: ${megabytes(status.bytesTotal)} once, then it stays on this machine`;

  return (
    <Tooltip label={title}>
      <button
        type="button"
        onClick={status.running ? undefined : start}
        disabled={status.running}
        data-testid="pack-button"
        data-phase={status.phase}
        aria-live="polite"
        className={`ml-1 flex h-[28px] items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 text-[length:var(--text-xs)] font-semibold ${
          failed
            ? "border-[color:var(--danger,#b3261e)] text-[color:var(--danger,#b3261e)] hover:bg-[var(--bg-hover)]"
            : "border-[color:var(--line-2)] text-[color:var(--fg-2)] hover:bg-[var(--bg-hover)] hover:text-[color:var(--fg-1)] disabled:opacity-70"
        }`}
      >
        <Icon name="export" size={13} />
        {label}
      </button>
    </Tooltip>
  );
}
