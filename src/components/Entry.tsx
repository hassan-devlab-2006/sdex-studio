"use client";

import { useEffect, useRef, useState } from "react";

/**
 * First launch: one question, then the app.
 *
 * Nothing here is a gate to get past. It asks what to call the person, says plainly that the work
 * stays on their machine, and opens the editor. The motion is one rise and one fade, so the window
 * settles instead of appearing.
 */

export function Entry({ onEnter }: { onEnter: (name: string) => void }) {
  const [name, setName] = useState("");
  const [shown, setShown] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 40);
    field.current?.focus();
    return () => clearTimeout(timer);
  }, []);

  const ready = name.trim().length > 0;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden bg-[var(--bg-0)]" data-testid="entry">
      {/* One soft light behind the card, so the window has a centre. */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70"
        style={{ background: "radial-gradient(circle, rgba(120,140,255,0.10) 0%, rgba(120,140,255,0.03) 45%, rgba(0,0,0,0) 70%)", filter: "blur(8px)" }}
      />
      <div
        className="relative w-[420px] transition-[opacity,transform] duration-500 ease-out"
        style={{ opacity: shown ? 1 : 0, transform: shown ? "translateY(0)" : "translateY(10px)" }}
      >
        <div className="mb-8 flex items-center gap-2.5">
          <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[6px] bg-[var(--fg-1)] text-[length:var(--text-sm)] font-bold text-[color:var(--bg-0)]">S</span>
          <span className="text-[length:var(--text-base)] font-semibold tracking-tight text-[color:var(--fg-1)]">SDEX Studio</span>
        </div>

        <h1 className="text-[length:28px] font-semibold leading-[1.15] tracking-tight text-[color:var(--fg-1)]">Your machine. Your projects.</h1>
        <p className="mt-2 text-[length:var(--text-md)] leading-relaxed text-[color:var(--fg-3)]">Build interfaces with an agent, edit them block by block, and keep every file here.</p>

        <form
          className="mt-7"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) onEnter(name);
          }}
        >
          <label htmlFor="entry-name" className="mb-1.5 block text-[length:var(--text-xs)] font-medium text-[color:var(--fg-3)]">
            What should this copy call you?
          </label>
          <input
            id="entry-name"
            ref={field}
            data-testid="entry-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            placeholder="Your name"
            className="h-[40px] w-full rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-1)] px-3 text-[length:var(--text-md)] text-[color:var(--fg-1)] outline-none transition-colors placeholder:text-[color:var(--fg-4)] focus:border-[color:var(--fg-3)]"
          />
          <button
            type="submit"
            data-testid="entry-start"
            disabled={!ready}
            className="mt-3 flex h-[40px] w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[var(--fg-1)] text-[length:var(--text-md)] font-semibold text-[color:var(--bg-0)] transition-opacity hover:opacity-90 disabled:opacity-30"
          >
            Start building
            <span aria-hidden className="text-[length:var(--text-md)]">→</span>
          </button>
        </form>

        <p className="mt-5 text-[length:var(--text-xs)] leading-relaxed text-[color:var(--fg-4)]">Nothing is uploaded. Your projects, your files and your keys stay on this machine.</p>
      </div>
    </div>
  );
}
