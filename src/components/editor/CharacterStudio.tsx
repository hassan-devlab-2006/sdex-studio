"use client";

import { useEffect, useRef, useState } from "react";
import {
  ACCESSORIES, ANIMS, BOTTOMS, CHARACTER_VIEWBOX, CLOTH_COLORS, GLASSES, HAIR_COLORS, HAIR_STYLES, HATS,
  SHOES, SKINS, TOPS, dominantColor, renderCharacter, type Opt,
} from "@/lib/ast/character";
import { AGENT_BODY, AGENT_KINDS, EXPRESSIONS, FAMILY_KINDS, OUTFITS } from "@/lib/ast/agents";
import { parseDanceCatalog, type DanceDefinition } from "@/lib/mascot/motion";
import { LazyMascot } from "@/components/mascot/LazyMascot";

type Props = { props: Record<string, string>; onProp: (key: string, value: string) => void; seed: string };

function Thumb({ props, id, active, label, onClick, view = "0 -40 200 330" }: { props: Record<string, string>; id: string; active: boolean; label: string; onClick: () => void; view?: string }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`flex flex-col items-center gap-0.5 rounded-[var(--radius-sm)] border p-1 ${active ? "border-[color:var(--fg-1)] bg-[var(--bg-raised)]" : "border-[var(--border)] bg-[var(--bg-2)] hover:border-[#34343e]"}`}
    >
      <svg viewBox={view} className="h-[46px] w-[36px]" dangerouslySetInnerHTML={{ __html: renderCharacter({ ...props, anim: "none" }, `t${id}`) }} />
      <span className="max-w-full truncate text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{label}</span>
    </button>
  );
}

function Swatches({ colors, value, onPick }: { colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {colors.map((c) => (
        <button type="button" key={c} onClick={() => onPick(c)} aria-label={c} className={`h-[18px] w-[18px] rounded-full border ${value.toLowerCase() === c.toLowerCase() ? "border-white ring-1 ring-white" : "border-[color:var(--line-1)]"}`} style={{ background: c }} />
      ))}
      <label className="relative h-[18px] w-[18px] cursor-pointer overflow-hidden rounded-full border border-dashed border-[var(--c-neutral-28)] text-center text-[length:var(--text-xs)] leading-[16px] text-[color:var(--fg-3)]">
        +
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#808080"} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-[var(--bg-raised)] px-3 py-2.5">
      <div className="mb-1.5 text-[length:var(--text-xs)] font-medium text-[color:var(--fg-3)]">{title}</div>
      {children}
    </div>
  );
}

function Grid({ list, field, props, onProp }: { list: Opt[]; field: string; props: Record<string, string>; onProp: Props["onProp"] }) {
  return (
    <div className="grid grid-cols-4 gap-1">
      {list.map((o) => (
        <Thumb key={o.id} id={`${field}${o.id}`} label={o.label} props={{ ...props, [field]: o.id }} active={props[field] === o.id} onClick={() => onProp(field, o.id)} />
      ))}
    </div>
  );
}

export function CharacterStudio({ props, onProp, seed }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<"top" | "bottom">("top");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [dances, setDances] = useState<DanceDefinition[]>([]);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const res = await fetch("/dances/index.json", { cache: "no-store" });
        const next = res.ok ? parseDanceCatalog(await res.json()) : [];
        if (live) setDances(next);
      } catch {
        if (live) setDances([]);
      }
    };
    void load();
    window.addEventListener("sdex-pack-installed", load);
    return () => { live = false; window.removeEventListener("sdex-pack-installed", load); };
  }, []);

  async function fromPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setNote("That file is not an image."); return; }
    setBusy(true);
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("load")); img.src = url; });
      const s = Math.min(img.width, img.height) * 0.6; // centre crop where a garment usually sits
      const sx = (img.width - s) / 2, sy = (img.height - s) / 2;
      const cv = document.createElement("canvas");
      cv.width = 96; cv.height = 96;
      const ctx = cv.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(img, sx, sy, s, s, 0, 0, 96, 96);
      const colour = dominantColor(ctx.getImageData(0, 0, 96, 96).data);
      const tex = cv.toDataURL("image/jpeg", 0.72);
      URL.revokeObjectURL(url);
      onProp("*", JSON.stringify(target === "top" ? { topColor: colour, topTex: tex } : { bottomColor: colour, bottomTex: tex }));
      setNote(`Applied to ${target}. Processed on this device, the photo was not uploaded.`);
    } catch {
      setNote("Could not read that photo. Try a JPG or PNG.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const agent = !!props.kind && props.kind !== "human";
  const human = !agent;
  return (
    <div className="pb-4">
      <div className="relative border-b border-[var(--bg-raised)] bg-[var(--bg-1)]">
        <div className="h-[230px] w-full"><LazyMascot props={props} fallback={<div className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Loading 3D...</div>} /></div>
        <span className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Drag to rotate 360°</span>
      </div>

      <Group title="Character type">
        <div className="flex flex-wrap gap-1">
          {AGENT_KINDS.map((k) => (
            <button type="button" key={k.id} onClick={() => onProp("*", JSON.stringify({ kind: k.id, ...(k.id === "human" ? {} : { bodyColor: AGENT_BODY[k.id] }) }))} className={`rounded-full border px-2 py-[3px] text-[length:var(--text-sm)] ${(props.kind || "human") === k.id ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-2)]" : "border-[color:var(--bg-4)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]"}`}>{k.label}</button>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between text-[length:var(--text-sm)] text-[color:var(--fg-2)]">
          <span>Auto-rotate</span>
          <button type="button" onClick={() => onProp("rotate", props.rotate === "off" ? "auto" : "off")} aria-pressed={props.rotate !== "off"} className={`h-[18px] w-[32px] rounded-full border ${props.rotate !== "off" ? "border-[color:var(--fg-1)] bg-[var(--fg-1)]" : "border-[color:var(--line-1)] bg-transparent"}`}><span className={`block h-[12px] w-[12px] rounded-full transition-transform ${props.rotate !== "off" ? "translate-x-[16px] bg-[var(--bg-2)]" : "translate-x-[2px] bg-[var(--fg-3)]"}`} /></button>
        </div>
      </Group>

      {agent && (
        <>
          <Group title="Expression">
            <div className="flex flex-wrap gap-1">
              {EXPRESSIONS.map((x) => (
                <button type="button" key={x.id} onClick={() => onProp("expr", x.id)} className={`rounded-full border px-2 py-[3px] text-[length:var(--text-sm)] ${(props.expr || "happy") === x.id ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-2)]" : "border-[color:var(--bg-4)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]"}`}>{x.label}</button>
              ))}
            </div>
          </Group>
          <Group title="Body color"><Swatches colors={CLOTH_COLORS} value={props.bodyColor || AGENT_BODY[props.kind]} onPick={(c) => onProp("bodyColor", c)} /></Group>
          {FAMILY_KINDS.includes(props.kind) && (
            <>
              <Group title="Outfit"><Grid list={OUTFITS} field="outfit" props={props} onProp={onProp} />
                <div className="mt-1.5"><Swatches colors={CLOTH_COLORS} value={props.outfitColor} onPick={(c) => onProp("outfitColor", c)} /></div>
                <div className="mt-1.5 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Trim color</div>
                <div className="mt-1"><Swatches colors={["#c1121f", "var(--c-amber-5)", "var(--c-sky-11)", "#303030", "#f472b6", "var(--accent)"]} value={props.trimColor} onPick={(c) => onProp("trimColor", c)} /></div>
              </Group>
            </>
          )}
          <Group title="Glow color"><Swatches colors={["var(--accent)", "#7aa2ff", "#ff7ab8", "var(--c-amber-6)", "var(--c-indigo-9)", "var(--success)", "var(--text-primary)"]} value={props.glowColor || "var(--accent)"} onPick={(c) => onProp("glowColor", c)} /></Group>
        </>
      )}

      <Group title={`Animation · ${ANIMS.length} presets`}>
        <div className="flex flex-wrap gap-1">
          {ANIMS.map((a) => (
            <button type="button" key={a.id} onClick={() => onProp("*", JSON.stringify({ anim: a.id, danceJson: "" }))} className={`rounded-full border px-2 py-[3px] text-[length:var(--text-sm)] ${props.anim === a.id ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-2)]" : "border-[color:var(--bg-4)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]"}`}>{a.label}</button>
          ))}
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">Speed</span>
          <input type="range" min="0.25" max="3" step="0.05" value={props.speed || "1"} onChange={(e) => onProp("speed", e.target.value)} className="h-1 flex-1 accent-white" />
          <span className="w-8 text-right text-[length:var(--text-xs)] tabular-nums text-[color:var(--fg-2)]">{Number(props.speed || 1).toFixed(2)}x</span>
        </div>
        {props.kind !== "flat" && props.kind !== "plush" && (
          <div className="mt-3 border-t border-[var(--bg-raised)] pt-2">
            <div className="mb-1.5 text-[length:var(--text-xs)] font-medium text-[color:var(--fg-3)]">Downloaded dances</div>
            {dances.length ? (
              <div className="flex flex-wrap gap-1">
                {dances.map((dance) => (
                  <button type="button" key={dance.id} onClick={() => onProp("*", JSON.stringify({ anim: dance.id, danceJson: JSON.stringify(dance) }))} className={`rounded-full border px-2 py-[3px] text-[length:var(--text-sm)] ${props.anim === dance.id ? "border-[color:var(--fg-1)] bg-[var(--fg-1)] text-[color:var(--bg-2)]" : "border-[color:var(--bg-4)] text-[color:var(--fg-2)] hover:border-[color:var(--line-2)]"}`}>{dance.label}</button>
                ))}
              </div>
            ) : <p className="text-[length:var(--text-xs)] leading-[1.4] text-[color:var(--fg-3)]">Download the Dances pack from the top bar to add more motions.</p>}
          </div>
        )}
      </Group>

      {human && <Group title="Photo to outfit">
        <div className="mb-1.5 flex gap-1">
          {(["top", "bottom"] as const).map((t) => (
            <button type="button" key={t} onClick={() => setTarget(t)} className={`flex-1 rounded-[var(--radius-sm)] border py-1 text-[length:var(--text-sm)] ${target === t ? "border-[color:var(--fg-1)] text-[color:var(--fg-1)]" : "border-[color:var(--bg-4)] text-[color:var(--fg-3)]"}`}>{t === "top" ? "Top" : "Bottom"}</button>
          ))}
        </div>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => fromPhoto(e.target.files?.[0])} />
        <div className="flex gap-1">
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="flex-1 rounded-[var(--radius-sm)] bg-[var(--fg-1)] py-1.5 text-[length:var(--text-sm)] font-medium text-[color:var(--bg-2)] disabled:opacity-50">{busy ? "Working..." : "Take or upload photo"}</button>
          {(props.topTex || props.bottomTex) && (
            <button type="button" onClick={() => { onProp("*", JSON.stringify({ topTex: "", bottomTex: "" })); setNote("Photo fabric removed."); }} className="rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] px-2 text-[length:var(--text-sm)] text-[color:var(--fg-2)]">Clear</button>
          )}
        </div>
        {note && <p className="mt-1.5 text-[length:var(--text-xs)] leading-[1.4] text-[color:var(--fg-3)]">{note}</p>}
      </Group>}

      {human && <Group title="Top"><Grid list={TOPS} field="top" props={props} onProp={onProp} /><div className="mt-1.5"><Swatches colors={CLOTH_COLORS} value={props.topColor} onPick={(c) => onProp("*", JSON.stringify({ topColor: c, topTex: "" }))} /></div></Group>}
      {human && <Group title="Bottom"><Grid list={BOTTOMS} field="bottom" props={props} onProp={onProp} /><div className="mt-1.5"><Swatches colors={CLOTH_COLORS} value={props.bottomColor} onPick={(c) => onProp("*", JSON.stringify({ bottomColor: c, bottomTex: "" }))} /></div></Group>}
      {human && <Group title="Shoes"><Grid list={SHOES} field="shoes" props={props} onProp={onProp} /><div className="mt-1.5"><Swatches colors={CLOTH_COLORS} value={props.shoesColor} onPick={(c) => onProp("shoesColor", c)} /></div></Group>}
      <Group title="Hat"><Grid list={HATS} field="hat" props={props} onProp={onProp} /><div className="mt-1.5"><Swatches colors={CLOTH_COLORS} value={props.hatColor} onPick={(c) => onProp("hatColor", c)} /></div></Group>
      <Group title="Glasses"><Grid list={GLASSES} field="glasses" props={props} onProp={onProp} /></Group>
      <Group title="Accessory"><Grid list={ACCESSORIES} field="acc" props={props} onProp={onProp} /><div className="mt-1.5"><Swatches colors={CLOTH_COLORS} value={props.accColor} onPick={(c) => onProp("accColor", c)} /></div></Group>
      {(human || props.kind === "chibi") && <Group title="Hair"><Grid list={HAIR_STYLES} field="hairStyle" props={props} onProp={onProp} /><div className="mt-1.5"><Swatches colors={HAIR_COLORS} value={props.hair} onPick={(c) => onProp("hair", c)} /></div></Group>}
      {(human || props.kind === "chibi") && <Group title="Skin"><Swatches colors={SKINS} value={props.skin} onPick={(c) => onProp("skin", c)} /></Group>}
    </div>
  );
}
