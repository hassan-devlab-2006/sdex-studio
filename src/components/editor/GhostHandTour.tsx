"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "sdex:onboarding:drag-tour-done";

export interface GhostHandTourProps {
  /** Force-show the overlay (for example from a "Replay guide" action). */
  forceVisible?: boolean;
  /** True once the user performs any real drag between projects. */
  completedByAction?: boolean;
  /** Optional Arabic/English override for the single-line instruction. */
  label?: string;
  /** Name of the site the hand starts in, shown on the source zone when the workspace is the demo's. */
  fromLabel?: string;
  /** Name of the site the hand is headed for. */
  toLabel?: string;
  /** Callback invoked when the overlay dismisses. */
  onDismiss?: () => void;
}

function readCompleted(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCompleted(): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, "1");
    }
  } catch {
    // Ignore storage quota or sandbox restrictions.
  }
}

/**
 * Lightweight first-run overlay showing an animated gray hand gliding from a
 * source section toward a drop zone on the neighboring project.
 *
 * Non-blocking (`pointer-events: none` on the animation layer) so users can
 * immediately grab and drag a real section to dismiss it.
 */
export function GhostHandTour({
  forceVisible = false,
  completedByAction = false,
  label = "اسحب أي قسم من هنا وحطّه في الموقع التاني",
  fromLabel,
  toLabel,
  onDismiss,
}: GhostHandTourProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (forceVisible) {
      setVisible(true);
      return;
    }
    setVisible(!readCompleted());
  }, [forceVisible]);

  useEffect(() => {
    if (!visible || !completedByAction) return;
    writeCompleted();
    setVisible(false);
    onDismiss?.();
  }, [completedByAction, onDismiss, visible]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        writeCompleted();
        setVisible(false);
        onDismiss?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onDismiss, visible]);

  if (!visible) return null;

  const dismiss = () => {
    writeCompleted();
    setVisible(false);
    onDismiss?.();
  };

  return (
    <div
      className="sdex-ghost-tour"
      role="status"
      aria-live="polite"
      data-testid="ghost-hand-tour"
    >
      <style>{`
        .sdex-ghost-tour {
          position: fixed;
          inset: 0;
          z-index: 60;
          pointer-events: none;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 16px;
        }
        .sdex-ghost-track {
          position: relative;
          width: min(520px, 82vw);
          height: 110px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 24px;
        }
        .sdex-ghost-zone {
          width: 112px;
          height: 68px;
          border-radius: 12px;
          border: 2px dashed rgba(148, 163, 184, 0.72);
          background: rgba(15, 23, 42, 0.08);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .sdex-ghost-zone-label {
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.01em;
          color: rgba(148, 163, 184, 0.95);
        }
        .sdex-ghost-zone--target .sdex-ghost-zone-label {
          color: rgba(125, 211, 252, 0.95);
        }
        .sdex-ghost-zone--target {
          border-color: rgba(56, 189, 248, 0.85);
          background: rgba(56, 189, 248, 0.12);
          animation: sdex-pulse-zone 2.4s ease-in-out infinite;
        }
        .sdex-ghost-hand {
          position: absolute;
          top: 34px;
          left: 56px;
          width: 36px;
          height: 36px;
          color: var(--c-sky-4);
          filter: drop-shadow(0 6px 14px rgba(15, 23, 42, 0.32));
          animation: sdex-drag-glide 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .sdex-ghost-pill {
          pointer-events: auto;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 8px 14px;
          border-radius: 9999px;
          background: rgba(15, 23, 42, 0.88);
          color: var(--c-sky-11);
          font-size: 13px;
          font-weight: 500;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.25);
        }
        .sdex-ghost-skip {
          background: transparent;
          border: 1px solid rgba(148, 163, 184, 0.45);
          color: var(--c-sky-7);
          border-radius: 9999px;
          padding: 2px 10px;
          font-size: 12px;
          cursor: pointer;
        }
        .sdex-ghost-skip:hover {
          background: rgba(255, 255, 255, 0.1);
          color: var(--c-neutral-48);
        }
        @keyframes sdex-drag-glide {
          0%, 12% {
            transform: translate3d(0, 0, 0) scale(1);
            opacity: 0.9;
          }
          28% {
            transform: translate3d(0, -6px, 0) scale(0.92);
            opacity: 1;
          }
          72% {
            transform: translate3d(calc(min(520px, 82vw) - 160px), -4px, 0) scale(0.94);
            opacity: 1;
          }
          86%, 100% {
            transform: translate3d(calc(min(520px, 82vw) - 160px), 2px, 0) scale(1);
            opacity: 0.2;
          }
        }
        @keyframes sdex-pulse-zone {
          0%, 55%, 100% {
            box-shadow: 0 0 0 0 rgba(56, 189, 248, 0);
          }
          76% {
            box-shadow: 0 0 0 8px rgba(56, 189, 248, 0.18);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .sdex-ghost-hand,
          .sdex-ghost-zone--target {
            animation: none;
          }
          .sdex-ghost-hand {
            left: calc(50% - 18px);
          }
        }
      `}</style>

      <div className="sdex-ghost-track" aria-hidden="true">
        <div className="sdex-ghost-zone">{fromLabel && <span className="sdex-ghost-zone-label">{fromLabel}</span>}</div>
        <div className="sdex-ghost-zone sdex-ghost-zone--target">{toLabel && <span className="sdex-ghost-zone-label">{toLabel}</span>}</div>
        <svg
          className="sdex-ghost-hand"
          viewBox="0 0 24 24"
          fill="currentColor"
          stroke="rgba(15,23,42,0.7)"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 11V6a2 2 0 0 0-4 0v4" />
          <path d="M14 10V4a2 2 0 0 0-4 0v6" />
          <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
          <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
        </svg>
      </div>

      <div className="sdex-ghost-pill">
        <span>{label}</span>
        <button
          type="button"
          className="sdex-ghost-skip"
          onClick={dismiss}
          data-testid="ghost-hand-tour-skip"
        >
          فهمت
        </button>
      </div>
    </div>
  );
}
