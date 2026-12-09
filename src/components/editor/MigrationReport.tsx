"use client";

import { migrationSentence, plural, type MigrationMode, type MigrationSide } from "@/lib/editor/migration";
import { Dialog, DialogContent } from "../ui/primitives";

/**
 * The migration report: what a cross-project swap will do, shown before anything is saved.
 *
 * A swap moves two parts into each other's projects, so both directions are listed: what the part
 * carries, what the migration changes to fit its new home, and what cannot come across. The change
 * is only written when the person confirms; cancelling leaves both projects exactly as they were.
 */
export type { MigrationSide };

export function MigrationReport({
  a,
  b,
  mode = "swap",
  placement,
  onApply,
  onCancel,
}: {
  a: MigrationSide;
  b?: MigrationSide;
  mode?: MigrationMode;
  placement?: string;
  onApply: () => void;
  onCancel: () => void;
}) {
  // "2 blocks" is plural, so the sentence has to agree with what is actually travelling.
  const many = /^\d+ blocks$/.test(a.part);
  const sentence = migrationSentence(a, b, mode);
  const sides = b ? [a, b] : [a];
  const totalMissing = sides.reduce((n, s) => n + s.report.cannotCarry.length, 0);
  const totalChanges = sides.reduce((n, s) => n + s.report.tokens.matched.length + s.report.fonts.length, 0);
  const routes = mode === "swap" && b ? [a, b] : [a];
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent
        label="Migration report"
        description={`${sentence} Nothing is saved until you confirm.`}
        width="660px"
        className="z-[140] border-[var(--bg-hover)] bg-[var(--bg-1)] shadow-[0_30px_80px_rgba(0,0,0,0.7)]"
        overlayClassName="z-[139] bg-black/65"
        testId="migration-report"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          window.requestAnimationFrame(() => {
            const target = document.querySelector<HTMLElement>('[data-testid="selection-transfer"]') ?? document.querySelector<HTMLElement>('[data-testid="tb-undo"]');
            target?.focus();
          });
        }}
      >
        <header className="flex flex-none items-start gap-3 border-b border-[color:var(--line-1)] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[length:var(--text-xl)] font-semibold tracking-[-0.01em] text-[color:var(--fg-1)]">Migration report</h2>
            <p className="mt-1 text-[length:var(--text-md)] leading-snug text-[color:var(--fg-3)]">
              {sentence} Nothing is saved until you confirm.
            </p>
            <div data-testid="mr-route" className="mt-3 flex flex-wrap items-center gap-2 text-[length:var(--text-sm)]">
              <span className="rounded-full border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2.5 py-1 font-medium text-[color:var(--fg-1)]">
                {mode === "swap" ? "Swap" : mode === "copy" ? "Copy" : "Move"}
              </span>
              {routes.map((side) => (
                <span key={`${side.from ?? side.project}-${side.project}-${side.part}`} className="rounded-full border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2.5 py-1 text-[color:var(--fg-2)]">
                  {side.part}: {side.from ?? side.project} → {side.project}
                </span>
              ))}
              {placement && <span className="rounded-full border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2.5 py-1 text-[color:var(--fg-2)]">Placement: {placement}</span>}
            </div>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close" className="ml-auto flex h-[28px] w-[28px] flex-none items-center justify-center rounded-[var(--radius-md)] text-[color:var(--fg-3)] hover:bg-[var(--bg-4)] hover:text-white">×</button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge testid="mr-carried" tone="ok">
              {plural(sides.reduce((n, s) => n + s.report.carried.nodes, 0), "node")} carried with children and props
            </Badge>
            <Badge testid="mr-changes" tone={totalChanges ? "warn" : "ok"}>
              {totalChanges ? `${plural(totalChanges, "look")} changed to fit the other project` : "looks already match"}
            </Badge>
            <Badge testid="mr-missing" tone={totalMissing ? "bad" : "ok"}>
              {totalMissing ? `${plural(totalMissing, "thing")} cannot come across` : "nothing missing"}
            </Badge>
          </div>

          <Side title={`Into ${a.project}`} side={a} />
          {b && <Side title={`Back into ${b.project}`} side={b} />}
        </div>

        <footer className="flex flex-none items-center gap-2 border-t border-[color:var(--line-1)] bg-[var(--bg-2)] px-5 py-3">
          <span className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">One Undo restores the source and destination.</span>
          <button type="button" onClick={onCancel} data-testid="migration-cancel" className="ml-auto h-[34px] rounded-[var(--radius-md)] border border-[color:var(--line-2)] px-3 text-[length:var(--text-md)] text-[color:var(--fg-2)] hover:border-[color:var(--line-3)] hover:text-[color:var(--fg-1)]">
            Cancel
          </button>
          <button type="button" onClick={onApply} data-testid="migration-apply" className="h-[34px] rounded-[var(--radius-md)] bg-[var(--fg-1)] px-4 text-[length:var(--text-md)] font-semibold text-[color:var(--bg-0)] hover:bg-white">
            {mode === "swap" ? "Swap them" : mode === "copy" ? (many ? "Copy them" : "Copy it") : many ? "Move them" : "Move it"}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

function Badge({ children, tone, testid }: { children: React.ReactNode; tone: "ok" | "warn" | "bad"; testid: string }) {
  const color = tone === "ok" ? "var(--success)" : tone === "warn" ? "var(--accent)" : "var(--danger)";
  return (
    <span data-testid={testid} className="flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[length:var(--text-sm)]" style={{ borderColor: color, color }}>
      <span aria-hidden className="h-[5px] w-[5px] rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 py-[3px]">
      <span className="w-[104px] flex-none text-[length:var(--text-sm)] text-[color:var(--fg-3)]">{label}</span>
      <span className="min-w-0 flex-1 text-[length:var(--text-sm)] text-[color:var(--fg-1)]">{value}</span>
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return <span aria-hidden className="inline-block h-[10px] w-[10px] rounded-[2px] border border-white/20 align-middle" style={{ background: color }} />;
}

function Side({ title, side }: { title: string; side: MigrationSide }) {
  const r = side.report;
  const carried = [
    plural(r.carried.nodes, "node"),
    plural(r.carried.props, "prop"),
    plural(r.carried.responsiveRules, "responsive rule"),
    plural(r.carried.assets, "asset"),
    plural(r.carried.interactions, "interaction"),
  ].join(", ");
  return (
    <section className="mb-3 rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-4 py-3" data-testid={`mr-side-${side.part}`}>
      <h3 className="mb-2 text-[length:var(--text-md)] font-semibold text-[color:var(--fg-1)]">{title}</h3>
      <Row label="Carries" value={carried} />
      {r.tokens.matched.length > 0 && (
        <Row
          label="Colours"
          value={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {r.tokens.matched.filter((t) => t.uses > 0).slice(0, 8).map((t) => (
                <span key={`${t.from}-${t.to}`} className="flex items-center gap-1 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-2)]">
                  <Swatch color={t.from} />
                  {t.from}
                  <span className="text-[color:var(--fg-3)]">to</span>
                  <Swatch color={t.to} />
                  {t.to}
                  <span className="text-[color:var(--fg-3)]">×{t.uses}</span>
                </span>
              ))}
            </span>
          }
        />
      )}
      {r.fonts.length > 0 && <Row label="Fonts" value={r.fonts.map((f) => `${f.from} to ${f.to}`).join("; ")} />}
      {r.recoloredNodes > 0 && <Row label="Repainted" value={plural(r.recoloredNodes, "node")} />}
      {r.cannotCarry.length === 0 && r.dependencies.missing.length === 0 ? (
        <Row label="Missing" value={<span className="text-[color:var(--success)]">Nothing. Everything this part needs exists in the other project.</span>} />
      ) : (
        <div className="mt-1">
          <span className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Missing</span>
          <ul className="mt-1 space-y-1">
            {r.cannotCarry.map((c) => (
              <li key={c.what} className="flex gap-2 text-[length:var(--text-sm)] text-[color:var(--fg-2)]">
                <span aria-hidden className="mt-[6px] h-[4px] w-[4px] flex-none rounded-full bg-[var(--danger)]" />
                <span>
                  <span className="text-[color:var(--fg-1)]">{c.what}</span>
                  <span className="text-[color:var(--fg-3)]"> - {c.why}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
