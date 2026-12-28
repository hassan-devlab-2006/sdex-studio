"use client";

import type { ReactNode } from "react";
import { Icon } from "../Icon";
import { TemplateThumb, TemplateTile } from "./frames";

/**
 * The first screen of the app. Three treatments of the same idea: the product shows its own output
 * before it says anything about itself. `fan` is the one that ships; `stage` and `wall` exist so a
 * different hero can be chosen without a rebuild.
 */

export type HeroVariant = "fan" | "stage" | "wall";
export type HeroTemplate = { id: string; name: string; categoryLabel: string; category: string };

type Stats = { templates: number; parts: number; characters: number };

/** One template per category first, so the fan never shows three near-identical pages. */
export function spreadTemplates<T extends { category: string }>(list: T[], n: number): T[] {
  const out: T[] = [];
  const seen = new Set<string>();
  for (const t of list) {
    if (seen.has(t.category)) continue;
    seen.add(t.category);
    out.push(t);
    if (out.length === n) return out;
  }
  for (const t of list) {
    if (out.includes(t)) continue;
    out.push(t);
    if (out.length === n) break;
  }
  return out;
}

const CTA = "group flex h-[44px] items-center gap-2 rounded-[11px] bg-[var(--fg-1)] pl-5 pr-4 text-[13.5px] font-semibold text-[var(--c-sky-0)] shadow-[0_1px_0_rgba(255,255,255,.6)_inset,0_10px_24px_-8px_rgba(0,0,0,.8)] transition-transform hover:-translate-y-[1px] hover:bg-white";
const CTA_GHOST = "flex h-[44px] items-center gap-2 rounded-[11px] border border-[var(--line-3)] bg-white/[0.04] px-4 text-[13.5px] font-medium text-[var(--fg-1)] transition-colors hover:border-[color:var(--fg-3)] hover:bg-white/[0.07]";

function Quiet({ children, onClick, testid }: { children: ReactNode; onClick?: () => void; testid?: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testid} className="text-[12.5px] text-[var(--fg-3)] underline-offset-[3px] transition-colors hover:text-[var(--fg-1)] hover:underline">
      {children}
    </button>
  );
}

function Eyebrow({ stats }: { stats: Stats }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[var(--line-2)] bg-white/[0.035] px-3 py-[5px] text-[12px] text-[var(--fg-2)]">
      <span aria-hidden className="h-[6px] w-[6px] rounded-full bg-[var(--accent)] shadow-[0_0_10px_2px_color-mix(in_srgb,var(--accent)_55%,transparent)]" />
      {stats.templates} templates · {stats.parts.toLocaleString()} parts · {stats.characters} characters
    </span>
  );
}

export function Hero({
  variant,
  templates,
  stats,
  onTemplates,
  onParts,
  onBlank,
  onImport,
  onDownload,
  adopt,
}: {
  variant: HeroVariant;
  templates: HeroTemplate[];
  stats: Stats;
  onTemplates: () => void;
  onParts: () => void;
  onBlank?: () => void;
  onImport?: () => void;
  onDownload?: () => void;
  adopt?: ReactNode;
}) {
  const picks = spreadTemplates(templates, 12);
  if (variant === "stage") return <Stage picks={picks} stats={stats} onTemplates={onTemplates} onBlank={onBlank} onDownload={onDownload} adopt={adopt} />;
  if (variant === "wall") return <Wall picks={picks} stats={stats} onTemplates={onTemplates} onParts={onParts} adopt={adopt} />;
  return <Fan picks={picks} stats={stats} onTemplates={onTemplates} onBlank={onBlank} onImport={onImport} onDownload={onDownload} adopt={adopt} />;
}

/* ------------------------------------------------------------------ fan */

function Fan({ picks, stats, onTemplates, onBlank, onImport, onDownload, adopt }: { picks: HeroTemplate[]; stats: Stats; onTemplates: () => void; onBlank?: () => void; onImport?: () => void; onDownload?: () => void; adopt?: ReactNode }) {
  return (
    <section data-testid="empty-projects" className="relative overflow-hidden border-b border-[var(--line-1)]">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(70% 90% at 78% 30%, color-mix(in srgb, var(--accent) 13%, transparent), transparent 70%)" }} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[240px]" style={{ background: "linear-gradient(to bottom, rgba(255,255,255,.035), transparent)" }} />
      <div className="relative mx-auto flex w-full max-w-[1400px] flex-col gap-10 px-6 pb-14 pt-12 lg:flex-row lg:items-center lg:gap-8 lg:px-10 lg:pb-16 lg:pt-16">
        <div className="min-w-0 flex-1 lg:max-w-[560px]">
          <Eyebrow stats={stats} />
          <h1 className="mt-6 text-[34px] font-semibold leading-[1.04] tracking-[-0.035em] text-[var(--fg-1)] sm:text-[42px] lg:text-[46px]">
            Start from a screen that already looks finished.
          </h1>
          <p className="mt-5 max-w-[480px] text-[14.5px] leading-[1.62] text-[var(--fg-2)] lg:text-[15.5px]">
            Every template is a real product interface, cut into blocks. Open one, swap any block for another, and export the code. Nothing to set up first.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" data-testid="home-start-template" onClick={onTemplates} className={CTA}>
              Start from a template
              <Icon name="chevron" size={14} className="transition-transform duration-150 group-hover:translate-x-[2px]" />
            </button>
            {onBlank && (
              <button type="button" data-testid="empty-blank" onClick={onBlank} className={CTA_GHOST}>
                <Icon name="plus" size={14} />
                New blank project
              </button>
            )}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
            {onDownload && <Quiet testid="home-templates" onClick={onDownload}>Download templates</Quiet>}
            {onImport && <Quiet testid="home-add-own" onClick={onImport}>Add your own</Quiet>}
            {adopt}
          </div>
        </div>

        {/* The work itself: three real pages, stacked the way a person would pin them. */}
        <div className="relative hidden min-w-0 flex-1 lg:block" aria-hidden>
          <div className="relative mx-auto h-[430px] w-full max-w-[560px]">
            {picks.slice(0, 3).map((t, i) => {
              const layout = [
                { left: "2%", top: "54px", rotate: "-6deg", w: 300, h: 206, z: 20, o: 1 },
                { left: "30%", top: "0px", rotate: "-1.5deg", w: 320, h: 220, z: 30, o: 1 },
                { left: "58%", top: "84px", rotate: "5deg", w: 300, h: 206, z: 10, o: 0.92 },
              ][i];
              return (
                <div
                  key={t.id}
                  className="absolute overflow-hidden rounded-[12px] border border-white/12 bg-[var(--bg-2)]"
                  style={{ left: layout.left, top: layout.top, width: layout.w, zIndex: layout.z, opacity: layout.o, transform: `rotate(${layout.rotate})`, boxShadow: "0 2px 4px rgba(0,0,0,.5), 0 30px 60px -12px rgba(0,0,0,.85), 0 0 0 1px rgba(255,255,255,.04) inset" }}
                >
                  <div className="flex h-[22px] items-center gap-1 border-b border-white/8 bg-white/[0.03] px-2">
                    <span className="h-[5px] w-[5px] rounded-full bg-white/25" />
                    <span className="h-[5px] w-[5px] rounded-full bg-white/18" />
                    <span className="h-[5px] w-[5px] rounded-full bg-white/12" />
                  </div>
                  <TemplateThumb id={t.id} width={layout.w} height={layout.h} scale={layout.w / 1000} fade={false} />
                  <div className="flex items-center gap-2 border-t border-white/8 bg-[#0b0d12] px-3 py-[7px]">
                    <span className="truncate text-[11.5px] font-medium text-[var(--ink-primary)]">{t.name}</span>
                    <span className="ml-auto flex-none rounded-full border border-white/10 px-2 py-[1px] text-[10.5px] text-[#8b94a3]">{t.categoryLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* On a narrow window the fan would be three postage stamps, so it is one honest card. */}
        <div className="lg:hidden">
          <div className="overflow-hidden rounded-[12px] border border-white/10 bg-[var(--bg-2)] shadow-[0_24px_50px_-16px_rgba(0,0,0,.9)]">
            <div className="flex h-[24px] items-center gap-1 border-b border-white/8 bg-white/[0.03] px-2.5">
              <span className="h-[5px] w-[5px] rounded-full bg-white/25" />
              <span className="h-[5px] w-[5px] rounded-full bg-white/18" />
              <span className="h-[5px] w-[5px] rounded-full bg-white/12" />
            </div>
            <TemplateTile id={picks[0]?.id ?? ""} ratio={0.62} />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- stage */

function Stage({ picks, stats, onTemplates, onBlank, onDownload, adopt }: { picks: HeroTemplate[]; stats: Stats; onTemplates: () => void; onBlank?: () => void; onDownload?: () => void; adopt?: ReactNode }) {
  return (
    <section data-testid="empty-projects" className="relative overflow-hidden border-b border-[var(--line-1)] px-6 pb-12 pt-12 lg:px-10 lg:pt-14">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(60% 60% at 50% 0%, color-mix(in srgb, var(--accent) 12%, transparent), transparent 72%)" }} />
      <div className="relative mx-auto max-w-[760px] text-center">
        <Eyebrow stats={stats} />
        <h1 className="mx-auto mt-6 max-w-[620px] text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-[var(--fg-1)] sm:text-[42px]">Pick a screen. Change everything.</h1>
        <p className="mx-auto mt-4 max-w-[520px] text-[14.5px] leading-[1.6] text-[var(--fg-2)]">
          {stats.templates} finished interfaces, {stats.parts.toLocaleString()} parts cut from them. Start on a screen that already works and make it yours.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={onTemplates} className={CTA}>Browse the templates<Icon name="chevron" size={14} /></button>
          {onBlank && <button type="button" onClick={onBlank} className={CTA_GHOST}><Icon name="plus" size={14} />New blank project</button>}
        </div>
        <div className="mt-5 flex items-center justify-center gap-4">
          {onDownload && <Quiet onClick={onDownload}>Download templates</Quiet>}
          {adopt}
        </div>
      </div>
      <div className="relative mx-auto mt-10 w-full max-w-[1040px]">
        <div className="overflow-hidden rounded-[14px] border border-white/12 bg-[var(--bg-2)] shadow-[0_40px_80px_-24px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.04)_inset]">
          <div className="flex h-[34px] items-center gap-2 border-b border-white/8 bg-white/[0.03] px-3">
            <span className="h-[7px] w-[7px] rounded-full bg-white/20" />
            <span className="h-[7px] w-[7px] rounded-full bg-white/15" />
            <span className="h-[7px] w-[7px] rounded-full bg-white/10" />
            <span className="mx-auto rounded-full bg-black/40 px-3 py-[2px] text-[10.5px] text-white/45">{picks[0]?.name ?? "Template"}</span>
          </div>
          <TemplateTile id={picks[0]?.id ?? ""} ratio={0.5} />
        </div>
        <div className="mt-4 grid grid-cols-5 gap-3">
          {picks.slice(1, 6).map((t) => (
            <div key={t.id} className="overflow-hidden rounded-[9px] border border-white/8 bg-[var(--bg-2)] opacity-80">
              <TemplateTile id={t.id} ratio={0.62} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- wall */

function Wall({ picks, stats, onTemplates, onParts, adopt }: { picks: HeroTemplate[]; stats: Stats; onTemplates: () => void; onParts: () => void; adopt?: ReactNode }) {
  return (
    <section data-testid="empty-projects" className="relative overflow-hidden border-b border-[var(--line-1)]">
      <div aria-hidden className="pointer-events-none absolute inset-0 grid h-full grid-cols-2 grid-rows-6 gap-3 p-3 opacity-[0.5] sm:grid-cols-3 sm:grid-rows-4 lg:grid-cols-4 lg:grid-rows-3">
        {picks.slice(0, 12).map((t) => (
          <div key={t.id} className="relative overflow-hidden rounded-[8px] border border-white/8 bg-[var(--bg-2)]">
            <div className="absolute inset-0"><TemplateTile id={t.id} ratio={0.62} fade={false} /></div>
          </div>
        ))}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "rgba(8,9,12,.55)" }} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(66% 62% at 50% 48%, rgba(8,9,12,.97), rgba(8,9,12,.88) 55%, rgba(8,9,12,.99) 100%)" }} />
      <div className="relative mx-auto flex min-h-[480px] max-w-[720px] flex-col items-center justify-center px-6 py-16 text-center lg:min-h-[560px]">
        <Eyebrow stats={stats} />
        <h1 className="mt-6 text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-[var(--fg-1)] sm:text-[42px]">The whole library, one click from the canvas.</h1>
        <p className="mt-4 max-w-[500px] text-[14.5px] leading-[1.6] text-[var(--fg-2)]">
          {stats.templates} interfaces and {stats.parts.toLocaleString()} parts, each one draggable straight into a project.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={onTemplates} className={CTA}>Browse the templates<Icon name="chevron" size={14} /></button>
          <button type="button" onClick={onParts} className={CTA_GHOST}>Start from a part</button>
        </div>
        {adopt && <div className="mt-6">{adopt}</div>}
      </div>
    </section>
  );
}
