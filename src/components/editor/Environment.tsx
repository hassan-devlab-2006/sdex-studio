"use client";

import { useCallback, useEffect, useState } from "react";

type Host = {
  local: boolean;
  os: string;
  shell: string;
  hostname: string;
  command: string | null;
  output: string | null;
  error?: string;
};

/**
 * Where the agent's commands would run, and one real command to prove it.
 *
 * The app asks its own server, which either answers from the machine it is installed on or says it is
 * hosted. Nothing here guesses: the line under it is the output of the check, or the reason it failed.
 */
export function Environment() {
  const [host, setHost] = useState<Host | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/host", { cache: "no-store" });
      const body = (await res.json()) as Host;
      if (!res.ok) {
        setError(body.error ?? `the check answered ${res.status}`);
        return;
      }
      setHost(body);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const local = host?.local ?? false;
  return (
    <div className="flex-none border-t border-[color:var(--line-2)] px-2.5 py-1.5" data-testid="environment">
      <div className="flex items-center gap-1.5 text-[length:var(--text-xs)]">
        <span
          aria-hidden
          className="h-1.5 w-1.5 flex-none rounded-full"
          style={{ background: host && local ? "var(--success)" : "var(--fg-4)" }}
        />
        <span className="text-[color:var(--fg-2)]">
          {host ? (local ? "This computer" : "Cloud sandbox") : "Checking where the agent runs…"}
        </span>
        {host && <span className="text-[color:var(--fg-4)]">{`· ${host.os} · ${host.shell}`}</span>}
        <button
          type="button"
          data-testid="environment-check"
          onClick={() => void check()}
          disabled={busy}
          className="ml-auto text-[length:var(--text-xs)] text-[color:var(--fg-3)] underline decoration-[color:var(--line-2)] underline-offset-2 hover:text-[color:var(--fg-1)] disabled:opacity-40"
        >
          {busy ? "Checking…" : "Check"}
        </button>
      </div>
      {host && !local && (
        <p className="mt-1 text-[length:var(--text-xs)] leading-[1.45] text-[color:var(--fg-4)]">
          The hosted app runs agents in a sandbox. The desktop app runs them on your machine.
        </p>
      )}
      {host?.output && (
        <p className="mt-1 truncate font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]" data-testid="environment-output">
          {host.output}
        </p>
      )}
      {error && (
        <p className="mt-1 text-[length:var(--text-xs)] text-[color:var(--danger)]" data-testid="environment-error">
          {error}
        </p>
      )}
    </div>
  );
}
