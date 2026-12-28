"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Category = "templates" | "company" | "images" | "characters" | "dances";
type Phase = "idle" | "manifest" | "parts" | "joining" | "verifying" | "done" | "failed";
type PackStatus = {
  category: Category;
  title: string;
  installed: boolean;
  version: number | null;
  files: number;
  bytes: number;
  running: boolean;
  phase: Phase;
  part: number;
  parts: number;
  bytesDone: number;
  bytesTotal: number;
  error: string | null;
};

type PackInfo = {
  category: Category;
  title: string;
  description: string;
  downloadBytes: number;
};

const PACKS: PackInfo[] = [
  {
    category: "templates",
    title: "Templates",
    description: "Ready-made, editable page and section layouts to help you start projects faster.",
    downloadBytes: 105_126_750,
  },
  {
    category: "company",
    title: "Company assets",
    description: "Company and product logos, plus fonts for branding your designs.",
    downloadBytes: 15_393_217,
  },
  {
    category: "images",
    title: "Images",
    description: "A large collection of brand and product photos used in your projects.",
    downloadBytes: 644_195_199,
  },
  {
    category: "characters",
    title: "Characters",
    description: "Characters, mascots, and emoji to add people and personality to your designs.",
    downloadBytes: 3_288_040,
  },
  {
    category: "dances",
    title: "Dances",
    description: "Motion presets that bring characters to life with simple animations.",
    downloadBytes: 2_364,
  },
];

const initial = (category: Category): PackStatus => ({
  category,
  title: PACKS.find((pack) => pack.category === category)?.title ?? category,
  installed: false,
  version: null,
  files: 0,
  bytes: 0,
  running: false,
  phase: "idle",
  part: 0,
  parts: 0,
  bytesDone: 0,
  bytesTotal: 0,
  error: null,
});

const formatSize = (bytes: number) => bytes >= 1_000_000_000
  ? `${(bytes / 1_000_000_000).toFixed(1)} GB`
  : bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toFixed(1)} MB`
    : bytes >= 1_000
      ? `${(bytes / 1_000).toFixed(1)} KB`
      : `${bytes} B`;

export function PackManager() {
  const [packs, setPacks] = useState<Partial<Record<Category, PackStatus>>>({});
  const [checked, setChecked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seen = useRef(new Set<Category>());

  const read = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/pack", { cache: "no-store" });
      if (!res.ok) return null;
      const body = await res.json() as { packs?: PackStatus[] };
      if (!Array.isArray(body.packs)) return null;
      setPacks(Object.fromEntries(body.packs.map((pack) => [pack.category, pack])) as Partial<Record<Category, PackStatus>>);
      for (const pack of body.packs) {
        if (pack.installed && !seen.current.has(pack.category)) {
          seen.current.add(pack.category);
          window.dispatchEvent(new CustomEvent("sdex-pack-installed", { detail: { category: pack.category } }));
        }
      }
      return body.packs;
    } catch {
      return null;
    } finally {
      setChecked(true);
    }
  }, []);

  useEffect(() => {
    let live = true;
    const tick = async () => {
      const statuses = await read();
      if (!live) return;
      if (statuses?.some((pack) => pack.running)) timer.current = setTimeout(tick, 1000);
    };
    void tick();
    return () => {
      live = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [read]);

  const start = useCallback(async (category: Category) => {
    const previous = packs[category] ?? initial(category);
    setPacks((all) => ({ ...all, [category]: { ...previous, running: true, phase: "manifest", error: null } }));
    try {
      const res = await fetch("/api/v1/pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category }),
      });
      const next = await res.json() as PackStatus & { error?: string };
      if (!res.ok) throw new Error(next.error || `request failed (${res.status})`);
      setPacks((all) => ({ ...all, [category]: next }));
      if (timer.current) clearTimeout(timer.current);
      const tick = async () => {
        const statuses = await read();
        if (statuses?.some((pack) => pack.running)) timer.current = setTimeout(tick, 1000);
      };
      timer.current = setTimeout(tick, 700);
    } catch (error) {
      setPacks((all) => ({
        ...all,
        [category]: {
          ...previous,
          running: false,
          phase: "failed",
          error: String((error as Error).message).slice(0, 240),
        },
      }));
    }
  }, [packs, read]);

  const installed = PACKS.filter((pack) => packs[pack.category]?.installed).length;

  return (
    <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[color:var(--bg-4)] bg-[var(--bg-1)]" data-testid="pack-manager">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--bg-raised)] px-4 py-4">
        <div>
          <h2 className="text-[13.5px] font-semibold text-[color:var(--fg-1)]">Choose what to download</h2>
          <p className="mt-1 text-[length:var(--text-sm)] leading-[1.5] text-[color:var(--fg-3)]">Each pack installs separately. Download only what you need; you can add the rest later.</p>
        </div>
        <span className="rounded-full border border-[color:var(--line-2)] px-2.5 py-1 text-[11px] font-medium text-[color:var(--fg-2)]" data-testid="pack-installed-count">{installed}/5 installed</span>
      </div>

      {PACKS.map((pack) => {
        const status = packs[pack.category] ?? initial(pack.category);
        const failed = status.phase === "failed";
        const percent = status.bytesTotal > 0 ? Math.min(100, Math.floor((status.bytesDone / status.bytesTotal) * 100)) : 0;
        const phaseLabel = status.phase === "manifest" ? "Preparing download…"
          : status.phase === "parts" ? `Downloading part ${status.part}/${status.parts} · ${percent}%`
            : status.phase === "joining" ? "Verifying and installing…"
              : status.phase === "verifying" ? "Checking files…"
                : status.installed ? `${status.files.toLocaleString()} files installed`
                  : checked ? "Not installed" : "Checking installation status…";

        return (
          <article key={pack.category} data-testid={`pack-row-${pack.category}`} className="border-t border-[var(--bg-raised)] px-4 py-4 first:border-t-0">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="text-[13px] font-semibold text-[color:var(--fg-1)]">{pack.title}</h3>
                  <span className="rounded-full bg-[var(--bg-raised)] px-2 py-0.5 text-[10px] font-medium text-[color:var(--fg-2)]">Download size: {formatSize(pack.downloadBytes)}</span>
                </div>
                <p className="mt-1 text-[length:var(--text-sm)] leading-[1.5] text-[color:var(--fg-3)]">{pack.description}</p>
                <p className="mt-1 text-[11px] text-[color:var(--fg-3)]" aria-live="polite">
                  {status.running && status.bytesTotal > 0 ? `${formatSize(status.bytesDone)} of ${formatSize(status.bytesTotal)} downloaded · ${phaseLabel}` : phaseLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void start(pack.category)}
                disabled={status.running || status.installed}
                data-testid={`pack-download-${pack.category}`}
                aria-label={`${status.installed ? "Installed" : failed ? "Retry download" : "Download"} ${pack.title} (${formatSize(pack.downloadBytes)})`}
                className={`min-h-[36px] min-w-[112px] rounded-[var(--radius-md)] border px-3 text-[length:var(--text-sm)] font-medium ${failed ? "border-[color:var(--danger,var(--c-red-4))] text-[color:var(--danger,var(--c-red-4))] hover:bg-[var(--bg-raised)]" : status.installed ? "border-[color:var(--line-1)] text-[color:var(--success,#68b984)]" : "border-[color:var(--line-2)] text-[color:var(--fg-1)] hover:bg-[var(--bg-raised)] disabled:opacity-60"}`}
              >
                {status.running ? "Downloading…" : status.installed ? "Installed" : failed ? "Retry" : "Download"}
              </button>
            </div>
            {status.running && status.bytesTotal > 0 && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--bg-raised)]" role="progressbar" aria-label={`${pack.title} download progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                <div className="h-full rounded-full bg-[var(--accent)] transition-[width]" style={{ width: `${percent}%` }} />
              </div>
            )}
            {failed && status.error && <p role="alert" className="mt-2 text-[11px] leading-[1.4] text-[color:var(--danger,var(--c-red-4))]">{status.error}</p>}
          </article>
        );
      })}
    </div>
  );
}
