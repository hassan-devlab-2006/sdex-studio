"use client";

import { useMemo, useState, type ReactNode } from "react";
import { KIND_LABEL, KIND_ORDER, kindCounts, searchAssets, type AssetItem, type AssetKind } from "@/lib/assets/catalog";
import { Icon } from "./Icon";

/**
 * The one browser. The home feed, the library panel and the canvas side picker all render this
 * component, so the search box, the chips, the grid, the hover state and the empty state are the
 * same everywhere and the counts cannot drift apart.
 *
 * A surface supplies the items and what picking one does. It does not bring its own grid.
 */

export type AssetBrowserProps = {
  items: AssetItem[];
  onPick: (item: AssetItem) => void;
  kinds?: AssetKind[];
  initialKind?: AssetKind | "all";
  /** Template-style cards carry a thumbnail; small parts are just a title and a meta line. */
  renderThumb?: (item: AssetItem) => ReactNode;
  /** Chips for a bucket inside one kind, e.g. template categories. */
  cats?: { id: string; label: string; count: number }[];
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyBody?: string;
  /** A pill on every card, for a surface where picking one always does the same thing. */
  pill?: string;
  /** Turn an item into a drag source, when the surface lets you drag it onto the canvas. */
  draggable?: boolean;
  /** Horizontal gutter for the toolbar, chips and grid, so a page can align with its own header. */
  gutter?: string;
  variant?: "panel" | "page";
};

export function AssetBrowser({
  items,
  onPick,
  kinds,
  initialKind = "all",
  renderThumb,
  cats,
  searchPlaceholder = "Search",
  emptyTitle = "Nothing matches",
  emptyBody = "Try a different word, or a different kind.",
  draggable = false,
  variant = "panel",
  gutter = "px-3",
  pill,
}: AssetBrowserProps) {
  const [kind, setKind] = useState<AssetKind | "all">(initialKind);
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => kindCounts(items), [items]);
  // A surface that offers one kind has nothing to switch between, so it starts on that kind
  // instead of "everything" - otherwise its category row has no parent kind to hang off.
  const onlyKind = kinds && kinds.length === 1 ? kinds[0] : null;
  const activeKind: AssetKind | "all" = onlyKind ?? kind;
  const shown = useMemo(() => searchAssets(items, query, activeKind, cat), [items, query, activeKind, cat]);
  const chipKinds = (kinds ?? KIND_ORDER).filter((k) => counts[k] > 0);
  const showCats = !!cats && cats.length > 1 && (activeKind === "template" || activeKind === "all");

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="asset-browser">
      <div className={`flex flex-none items-center gap-2 border-b border-[color:var(--line-1)] ${gutter} py-2`}>
        <div className={`flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-3)] px-2 focus-within:border-[color:var(--accent-line)] ${variant === "page" ? "max-w-[340px]" : ""}`}>
          <Icon name="search" size={14} className="text-[color:var(--fg-3)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full bg-transparent text-[length:var(--text-md)] text-[color:var(--fg-1)] outline-none placeholder:text-[color:var(--fg-4)]"
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="flex h-4 w-4 items-center justify-center rounded-full text-[color:var(--fg-3)] hover:bg-[var(--bg-5)] hover:text-[color:var(--fg-1)]">×</button>
          )}
        </div>
      </div>

      {/* One kind means there is nothing to switch between, so the row would only add noise. */}
      {chipKinds.length > 1 && (
      <div className={`flex flex-none items-center gap-1 overflow-x-auto ${gutter} py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
        {(["all", ...chipKinds] as (AssetKind | "all")[]).map((k) => {
          const active = kind === k;
          const n = k === "all" ? items.length : counts[k as AssetKind];
          return (
            <button
              key={k}
              type="button"
              data-testid={`asset-kind-${k}`}
              aria-pressed={active}
              onClick={() => { setKind(k); setCat("all"); }}
              className={`flex h-6 flex-none items-center gap-1.5 rounded-full border px-2.5 text-[length:var(--text-sm)] ${active ? "border-[color:var(--text-primary)] bg-[var(--text-primary)] text-[color:var(--bg-canvas)]" : "border-[color:var(--line-2)] text-[color:var(--fg-3)] hover:border-[color:var(--line-3)] hover:text-[color:var(--fg-2)]"}`}
            >
              {k === "all" ? "Everything" : KIND_LABEL[k]}
              <span className={active ? "text-[color:var(--bg-canvas)]" : "text-[color:var(--fg-4)]"}>{n}</span>
            </button>
          );
        })}
      </div>
      )}

      {showCats && cats && (
        <div className={`flex flex-none items-center gap-1 overflow-x-auto ${gutter} pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
          {[{ id: "all", label: "All", count: counts.template }, ...cats].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              aria-pressed={cat === c.id}
              className={`h-6 flex-none rounded-full border px-2 text-[length:var(--text-sm)] ${cat === c.id ? "border-[color:var(--line-3)] bg-[var(--bg-4)] text-[color:var(--fg-1)]" : "border-transparent text-[color:var(--fg-3)] hover:text-[color:var(--fg-2)]"}`}
            >
              {c.label}<span className="ml-1 text-[color:var(--fg-4)]">{c.count}</span>
            </button>
          ))}
        </div>
      )}

      <div className={`min-h-0 flex-1 overflow-y-auto ${gutter} pb-6`}>
        {shown.length === 0 ? (
          <div className="mx-auto mt-10 max-w-[280px] text-center" data-testid="asset-empty">
            <span className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-3)] text-[color:var(--fg-3)]">
              <Icon name="search" size={16} />
            </span>
            <p className="text-[length:var(--text-lg)] font-medium text-[color:var(--fg-1)]">{emptyTitle}</p>
            <p className="mt-1 text-[length:var(--text-md)] leading-relaxed text-[color:var(--fg-3)]">{emptyBody}</p>
          </div>
        ) : (
          <div className={variant === "page" ? "grid gap-3" : "grid grid-cols-2 gap-2"} style={variant === "page" ? { gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" } : undefined}>
            {shown.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid="asset-item"
                data-asset-id={item.id}
                onClick={() => onPick(item)}
                draggable={draggable && Boolean(item.drag)}
                onDragStart={(e) => {
                  if (!item.drag) return;
                  e.dataTransfer.effectAllowed = "copyMove";
                  e.dataTransfer.setData(item.drag.mime, typeof item.drag.payload === "string" ? item.drag.payload : JSON.stringify(item.drag.payload));
                  e.dataTransfer.setData("text/plain", "forge");
                }}
                className={`group relative flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[color:var(--line-2)] bg-[var(--bg-3)] text-left transition-[border-color,box-shadow,transform] duration-[var(--motion-hover)] hover:-translate-y-[1px] hover:border-[color:var(--line-3)] hover:shadow-[0_10px_24px_rgba(0,0,0,0.4)] ${draggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
              >
                {pill && (
                  <span className="pointer-events-none absolute right-2 top-2 z-10 rounded-full border border-[color:var(--line-3)] bg-[color:var(--bg-0)]/85 px-2 py-[2px] text-[length:var(--text-xs)] font-medium text-[color:var(--fg-1)] backdrop-blur">{pill}</span>
                )}
                {renderThumb && (
                  <span className="pointer-events-none block w-full overflow-hidden border-b border-[color:var(--line-2)] bg-[var(--bg-2)]">{renderThumb(item)}</span>
                )}
                <span className="flex min-w-0 flex-col gap-0.5 px-3 py-2.5">
                  <span className="truncate text-[length:var(--text-lg)] font-medium text-[color:var(--fg-1)]" title={item.title}>{item.title}</span>
                  {item.meta && <span className="truncate text-[length:var(--text-sm)] text-[color:var(--fg-3)]" title={item.meta}>{item.meta}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
