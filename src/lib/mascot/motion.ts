export type Pose = {
  y: number; ry: number; rz: number; rx: number; hz: number; hx: number; hy: number;
  al: number; ar: number; alx: number; arx: number; ll: number; lr: number;
  blink: number; eyeX: number; glow: number; tail: number; sc: number; px: number;
};

export type DanceTrack = {
  wave: "sin" | "cos" | "abs-sin" | "triangle";
  amplitude: number;
  cycles?: number;
  phase?: number;
  offset?: number;
};
export type DanceDefinition = {
  id: string;
  label: string;
  duration: number;
  tracks: Partial<Record<keyof Pose, DanceTrack>>;
};
export type DanceCatalog = { version: number; dances: DanceDefinition[] };

const POSE_KEYS = new Set<keyof Pose>([
  "y", "ry", "rz", "rx", "hz", "hx", "hy", "al", "ar", "alx", "arx", "ll", "lr",
  "blink", "eyeX", "glow", "tail", "sc", "px",
]);

/** Accept only a small, declarative motion schema; downloaded packs never execute code. */
export function parseDanceCatalog(value: unknown): DanceDefinition[] {
  if (!value || typeof value !== "object") return [];
  const catalog = value as Partial<DanceCatalog>;
  if (catalog.version !== 1 || !Array.isArray(catalog.dances) || catalog.dances.length > 100) return [];
  const seen = new Set<string>();
  const result: DanceDefinition[] = [];
  for (const item of catalog.dances) {
    if (!item || typeof item !== "object") continue;
    const dance = item as Partial<DanceDefinition>;
    if (typeof dance.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(dance.id) || seen.has(dance.id)
      || typeof dance.label !== "string" || dance.label.trim().length < 1 || dance.label.length > 48
      || !Number.isFinite(dance.duration) || Number(dance.duration) < 0.25 || Number(dance.duration) > 12
      || !dance.tracks || typeof dance.tracks !== "object") continue;
    const tracks: DanceDefinition["tracks"] = {};
    for (const [key, rawTrack] of Object.entries(dance.tracks)) {
      if (!POSE_KEYS.has(key as keyof Pose) || !rawTrack || typeof rawTrack !== "object") continue;
      const track = rawTrack as Partial<DanceTrack>;
      if (!(track.wave === "sin" || track.wave === "cos" || track.wave === "abs-sin" || track.wave === "triangle")
        || !Number.isFinite(track.amplitude) || Math.abs(Number(track.amplitude)) > 6
        || (track.offset !== undefined && (!Number.isFinite(track.offset) || Math.abs(Number(track.offset)) > 6))
        || (track.cycles !== undefined && (!Number.isFinite(track.cycles) || Number(track.cycles) < 0.1 || Number(track.cycles) > 8))
        || (track.phase !== undefined && (!Number.isFinite(track.phase) || Math.abs(Number(track.phase)) > 100))) continue;
      tracks[key as keyof Pose] = {
        wave: track.wave,
        amplitude: Number(track.amplitude),
        ...(track.cycles === undefined ? {} : { cycles: Number(track.cycles) }),
        ...(track.phase === undefined ? {} : { phase: Number(track.phase) }),
        ...(track.offset === undefined ? {} : { offset: Number(track.offset) }),
      };
    }
    if (!Object.keys(tracks).length) continue;
    seen.add(dance.id);
    result.push({ id: dance.id, label: dance.label.trim(), duration: Number(dance.duration), tracks });
  }
  return result;
}

const base = (): Pose => ({
  y: 0, ry: 0, rz: 0, rx: 0, hz: 0, hx: 0, hy: 0,
  al: 0.12, ar: 0.12, alx: 0, arx: 0, ll: 0, lr: 0,
  blink: 1, eyeX: 0, glow: 1, tail: 0, sc: 1, px: 0,
});

function dancePose(definition: DanceDefinition, t: number): Pose {
  const pose = base();
  const seconds = Math.max(0.25, Math.min(12, Number(definition.duration) || 1));
  for (const [key, track] of Object.entries(definition.tracks) as [keyof Pose, DanceTrack][]) {
    const cycles = Math.max(0.1, Math.min(8, Number(track.cycles) || 1));
    const phase = ((t / seconds) * cycles * Math.PI * 2) + (Number(track.phase) || 0);
    const raw = track.wave === "cos" ? Math.cos(phase)
      : track.wave === "abs-sin" ? Math.abs(Math.sin(phase))
        : track.wave === "triangle" ? (2 / Math.PI) * Math.asin(Math.sin(phase))
          : Math.sin(phase);
    const value = (Number(track.offset) || 0) + raw * Math.max(-6, Math.min(6, Number(track.amplitude) || 0));
    if (Number.isFinite(value)) pose[key] = value;
  }
  return pose;
}

/** Pure motion evaluator shared by the editor and generated 3D character source. */
export function poseFor(anim: string, t: number, dances: readonly DanceDefinition[] = []): Pose {
  const extraDance = dances.find((dance) => dance.id === anim);
  if (extraDance) return dancePose(extraDance, t);

  const s = Math.sin, c = Math.cos, p = base();
  const sw = (hz: number) => s(t * hz * Math.PI * 2);
  p.glow = 0.8 + 0.2 * sw(0.7);
  p.y = 0.02 * sw(0.6);
  const blinkLoop = (per: number) => ((t % per) / per > 0.94 ? 0.1 : 1);
  p.blink = blinkLoop(3.2);
  switch (anim) {
    case "wave": p.ar = 2.6 + 0.4 * sw(2.4); p.hz = 0.06 * sw(1.2); break;
    case "dance": p.y = 0.1 * Math.abs(sw(1.6)); p.rz = 0.1 * sw(0.8); p.al = 1.8 + 0.5 * sw(1.6); p.ar = 1.8 - 0.5 * sw(1.6); p.ll = 0.3 * sw(0.8); p.lr = -0.3 * sw(0.8); p.hz = 0.15 * sw(1.6); break;
    case "walk": p.ll = 0.6 * sw(1.2); p.lr = -0.6 * sw(1.2); p.alx = -0.5 * sw(1.2); p.arx = 0.5 * sw(1.2); p.y = 0.03 * Math.abs(sw(2.4)); p.ry = 0.35; break;
    case "run": p.ll = 1 * sw(2.2); p.lr = -1 * sw(2.2); p.alx = -1.1 * sw(2.2); p.arx = 1.1 * sw(2.2); p.y = 0.08 * Math.abs(sw(4.4)); p.rx = 0.18; p.ry = 0.35; break;
    case "jump": case "hop": p.y = 0.55 * Math.max(0, sw(0.9)); p.al = p.ar = 1.2 * Math.max(0, sw(0.9)) + 0.1; p.sc = 1 - 0.04 * Math.min(0, sw(0.9)); break;
    case "spin": case "twirl": p.ry = t * (anim === "spin" ? 3.2 : 5.5); p.al = p.ar = anim === "twirl" ? 1.6 : 0.5; break;
    case "clap": p.al = p.ar = 0.9; p.alx = -1.3 + 0.35 * sw(3); p.arx = -1.3 + 0.35 * sw(3); p.hz = 0.05 * sw(3); break;
    case "nod": p.hx = 0.25 * sw(1.1); break;
    case "shake": p.hy = 0.5 * sw(1.6); break;
    case "float": case "hover": p.y = 0.22 + 0.14 * sw(0.5); p.rz = 0.04 * sw(0.35); p.al = p.ar = 0.5; p.ll = p.lr = 0.2; break;
    case "wobble": p.rz = 0.2 * sw(1.1); p.hz = 0.1 * sw(1.1); break;
    case "bounce": p.y = 0.25 * Math.abs(sw(1.1)); p.sc = 1 + 0.04 * c(t * 7); break;
    case "flex": p.al = p.ar = 1.7; p.alx = 0; p.hz = 0; p.sc = 1 + 0.03 * sw(1.4); break;
    case "sway": p.rz = 0.1 * sw(0.6); p.al = 0.3 + 0.2 * sw(0.6); p.ar = 0.3 - 0.2 * sw(0.6); break;
    case "kick": p.lr = -0.9 * Math.max(0, sw(1.2)); p.arx = 0.6 * Math.max(0, sw(1.2)); break;
    case "bow": p.rx = 0.7 * (0.5 + 0.5 * sw(0.45)); p.hx = 0.2; break;
    case "cheer": p.al = p.ar = 2.8 + 0.3 * sw(3); p.y = 0.15 * Math.abs(sw(1.5)); break;
    case "sleepy": p.hz = 0.2 + 0.05 * sw(0.4); p.hx = 0.3; p.blink = 0.15; p.y = -0.03; break;
    case "punch": p.arx = -1.5 * Math.max(0, sw(2)); p.alx = 0.3; p.ry = -0.3; break;
    case "salute": p.ar = 2.4; p.arx = -0.2; p.hz = 0.04; break;
    case "moonwalk": p.ll = 0.4 * sw(1); p.lr = -0.4 * sw(1); p.px = 0.12 * sw(0.5); p.ry = 1.2; break;
    case "blink": p.blink = blinkLoop(1.3); break;
    case "scan": p.eyeX = 0.12 * sw(0.6); p.hy = 0.5 * sw(0.3); break;
    case "think": p.ar = 1.6; p.arx = -1.1; p.hz = 0.14; p.eyeX = 0.06 * sw(0.4); p.glow = 0.5 + 0.5 * Math.abs(sw(0.8)); break;
    case "typing": p.alx = -1.2 + 0.4 * sw(4); p.arx = -1.2 - 0.4 * sw(4); p.al = p.ar = 0.5; p.hx = 0.15 + 0.04 * sw(0.5); break;
    case "glitch": { const k = Math.floor(t * 9); const r = s(k * 91.7) * 43758.5453 % 1; p.px = k % 3 === 0 ? 0.16 * r : 0; p.ry = k % 4 === 0 ? 0.3 * r : 0; p.blink = k % 5 === 0 ? 0.2 : 1; p.glow = k % 2 ? 1 : 0.3; break; }
    case "pulse": p.sc = 1 + 0.06 * sw(1); p.glow = 0.4 + 0.6 * (0.5 + 0.5 * sw(1)); break;
    case "shy": p.hz = 0.25; p.hx = 0.25; p.al = p.ar = 0.5; p.alx = p.arx = -0.9; p.rz = 0.03 * sw(0.5); break;
    case "dizzy": p.hz = 0.25 * sw(1.4); p.rz = 0.1 * sw(0.9); p.eyeX = 0.1 * c(t * 8); p.blink = 0.7 + 0.3 * s(t * 8); break;
    case "wag": p.tail = 0.6 * sw(2.2); p.y = 0.04 * Math.abs(sw(1.1)); p.hz = 0.07 * sw(1.1); break;
    case "boot": { const k = (t % 3.4) / 3.4; p.sc = k < 0.12 ? 0.05 + k * 8 : 1 + 0.06 * s(k * 40) * Math.exp(-k * 7); p.glow = k < 0.3 ? s(t * 40) * 0.5 + 0.5 : 1; break; }
    case "peek": { const k = (t % 4) / 4; p.px = (k < 0.25 ? 1 - k * 4 : k > 0.75 ? (k - 0.75) * 4 : 0) * 0.9; p.rz = p.px * -0.3; break; }
    case "none": return { ...base(), blink: 1 };
    default: p.hz = 0.04 * sw(0.35); p.al = 0.14 + 0.03 * sw(0.7); p.ar = 0.14 + 0.03 * s(t * 4.4 + 1);
  }
  return p;
}
