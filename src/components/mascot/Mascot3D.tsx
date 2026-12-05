"use client";
/**
 * Real 3D character (three.js via react-three-fiber). Drag to orbit 360 degrees.
 * All shapes are procedural primitives, so there is no model file and no licence to carry.
 * This file is self-contained on purpose: the code export ships it as is.
 */
import { Component, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, RoundedBox, ContactShadows } from "@react-three/drei";
import { useMemo, useRef, useState } from "react";
import type { Group } from "three";
import * as THREE from "three";

type P = Record<string, string | undefined>;
const hex = (v: string | undefined, d: string) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
const AGENT_BODY: Record<string, string> = { bolt: "#e8ecf4", blob: "#7bd88f", chibi: "var(--fg-1)", orb: "#c9d6ff", catbot: "#ffd6a5", cube: "#ffcf5c", ghost: "#f4f4fb", dotty: "#ff8a5c", pinchy: "#e8643c", bitpet: "#6ec1ff", fluff: "#eef3fb", bun: "#f6d9e6", gizmo: "#ffd166" };
const KINDS = ["human", "bolt", "blob", "chibi", "orb", "catbot", "cube", "ghost", "dotty", "pinchy", "bitpet", "fluff", "bun", "gizmo"];
const SKIN = ["#f6d5b8", "#e8b896", "#c68e66", "#8d5a3b", "#5c3a24"];
// head centre height per kind, and how high hats sit above it
const HEAD: Record<string, { y: number; r: number }> = {
  human: { y: 2.05, r: 0.42 }, bolt: { y: 2.0, r: 0.5 }, blob: { y: 1.3, r: 0.62 }, chibi: { y: 2.05, r: 0.62 },
  orb: { y: 1.45, r: 0.72 }, dotty: { y: 1.0, r: 0.8 }, pinchy: { y: 0.95, r: 0.5 }, bitpet: { y: 1.05, r: 0.47 }, fluff: { y: 1.75, r: 0.58 }, bun: { y: 1.7, r: 0.55 }, gizmo: { y: 1.0, r: 0.5 }, catbot: { y: 2.0, r: 0.5 }, cube: { y: 2.0, r: 0.46 }, ghost: { y: 1.5, r: 0.62 },
};

type Pose = { y: number; ry: number; rz: number; rx: number; hz: number; hx: number; hy: number; al: number; ar: number; alx: number; arx: number; ll: number; lr: number; blink: number; eyeX: number; glow: number; tail: number; sc: number; px: number };
const base = (): Pose => ({ y: 0, ry: 0, rz: 0, rx: 0, hz: 0, hx: 0, hy: 0, al: 0.12, ar: 0.12, alx: 0, arx: 0, ll: 0, lr: 0, blink: 1, eyeX: 0, glow: 1, tail: 0, sc: 1, px: 0 });

function pose(anim: string, t: number): Pose {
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

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => <meshStandardMaterial color={color} roughness={0.38} metalness={0.05} {...extra} />;
const shade = (h: string, a: number) => { const c = new THREE.Color(h); return "#" + c.lerp(new THREE.Color(a > 0 ? "#ffffff" : "#000000"), Math.abs(a)).getHexString(); };

function Eyes({ expr, color, gap, y, z, size = 1, ink }: { expr: string; color: string; gap: number; y: number; z: number; size?: number; ink?: string }) {
  const m = <meshBasicMaterial color={ink ?? color} />;
  const e = (x: number, kind: string) => {
    if (kind === "line") return <mesh key={x} position={[x, y, z]}><boxGeometry args={[0.15 * size, 0.035, 0.02]} />{m}</mesh>;
    if (kind === "arc") return <mesh key={x} position={[x, y, z]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.065 * size, 0.018, 8, 16, Math.PI]} />{m}</mesh>;
    if (kind === "big") return <mesh key={x} position={[x, y, z]}><sphereGeometry args={[0.1 * size, 16, 16]} />{m}</mesh>;
    if (kind === "heart") return <mesh key={x} position={[x, y, z]}><sphereGeometry args={[0.085 * size, 12, 12]} /><meshBasicMaterial color="#ff5c7a" /></mesh>;
    if (kind === "visor") return <mesh key={x} position={[x, y, z]}><boxGeometry args={[0.2 * size, 0.1 * size, 0.02]} />{m}</mesh>;
    return <mesh key={x} position={[x, y, z]} scale={[1, 1.25, 0.6]}><sphereGeometry args={[0.065 * size, 16, 16]} />{m}</mesh>;
  };
  const kinds: Record<string, [string, string]> = { happy: ["arc", "arc"], calm: ["dot", "dot"], wow: ["big", "big"], sleepy: ["line", "line"], wink: ["dot", "arc"], love: ["heart", "heart"], cool: ["visor", "visor"], focus: ["line", "line"] };
  const [a, b] = kinds[expr] ?? kinds.happy;
  return <>{e(-gap, a)}{e(gap, b)}</>;
}

function Mouth({ expr, y, z, color }: { expr: string; y: number; z: number; color: string }) {
  if (expr === "wow") return <mesh position={[0, y, z]}><sphereGeometry args={[0.05, 12, 12]} /><meshBasicMaterial color={color} /></mesh>;
  if (expr === "sleepy") return <mesh position={[0, y, z]}><boxGeometry args={[0.09, 0.025, 0.02]} /><meshBasicMaterial color={color} /></mesh>;
  return <mesh position={[0, y, z]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.055, 0.015, 8, 16, Math.PI]} /><meshBasicMaterial color={color} /></mesh>;
}

function Hat({ id, color, top }: { id: string; color: string; top: number }) {
  const m = mat(color);
  switch (id) {
    case "cap": return <group position={[0, top - 0.1, 0]}><mesh><sphereGeometry args={[top * 0.0 + 0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />{m}</mesh><mesh position={[0, -0.02, 0.45]} scale={[1, 0.2, 1]}><cylinderGeometry args={[0.35, 0.35, 0.2, 24]} />{m}</mesh></group>;
    case "beanie": return <group position={[0, top - 0.12, 0]}><mesh><sphereGeometry args={[0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 1.9]} />{m}</mesh><mesh position={[0, 0.5, 0]}><sphereGeometry args={[0.1, 12, 12]} />{mat("#fff")}</mesh></group>;
    case "crown": return <group position={[0, top - 0.05, 0]}><mesh><cylinderGeometry args={[0.32, 0.28, 0.2, 5]} />{mat("#f5c542", { metalness: 0.7, roughness: 0.25 })}</mesh>{[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[Math.sin((i / 5) * 6.283) * 0.3, 0.17, Math.cos((i / 5) * 6.283) * 0.3]}><coneGeometry args={[0.06, 0.18, 6]} />{mat("#f5c542", { metalness: 0.7, roughness: 0.25 })}</mesh>)}</group>;
    case "wizard": return <group position={[0, top - 0.05, 0]}><mesh><cylinderGeometry args={[0.6, 0.6, 0.03, 24]} />{m}</mesh><mesh position={[0, 0.4, 0]}><coneGeometry args={[0.36, 0.8, 24]} />{m}</mesh></group>;
    case "headband": return <mesh position={[0, top - 0.3, 0]}><torusGeometry args={[0.48, 0.05, 8, 32]} />{m}</mesh>;
    case "cowboy": return <group position={[0, top - 0.04, 0]}><mesh><cylinderGeometry args={[0.7, 0.7, 0.04, 28]} />{m}</mesh><mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.3, 0.38, 0.28, 24]} />{m}</mesh></group>;
    case "helmet": return <mesh position={[0, top - 0.2, 0]}><sphereGeometry args={[0.56, 24, 16, 0, Math.PI * 2, 0, Math.PI / 1.7]} />{mat(color, { metalness: 0.5, roughness: 0.3 })}</mesh>;
    case "chef": return <group position={[0, top + 0.12, 0]}><mesh><cylinderGeometry args={[0.3, 0.3, 0.2, 20]} />{mat("#fafafa")}</mesh><mesh position={[0, 0.25, 0]}><sphereGeometry args={[0.36, 20, 16]} />{mat("#fafafa")}</mesh></group>;
    case "party": return <mesh position={[0, top + 0.28, 0]} rotation={[0, 0, 0.1]}><coneGeometry args={[0.24, 0.62, 20]} />{m}</mesh>;
    case "tophat": return <group position={[0, top - 0.02, 0]}><mesh><cylinderGeometry args={[0.46, 0.46, 0.04, 28]} />{mat("#16161a")}</mesh><mesh position={[0, 0.24, 0]}><cylinderGeometry args={[0.28, 0.3, 0.46, 28]} />{mat("#16161a")}</mesh><mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.305, 0.31, 0.08, 28]} />{mat(color)}</mesh></group>;
    case "beret": return <group position={[0, top - 0.1, 0]} rotation={[0, 0, 0.18]}><mesh scale={[1, 0.38, 1]}><sphereGeometry args={[0.5, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />{m}</mesh><mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.03, 0.03, 0.08, 8]} />{m}</mesh></group>;
    case "bucket": return <group position={[0, top - 0.06, 0]}><mesh><cylinderGeometry args={[0.34, 0.4, 0.3, 24]} />{m}</mesh><mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.6, 0.6, 0.03, 28]} />{m}</mesh></group>;
    default: return null;
  }
}

function Glasses({ id, z, y }: { id: string; z: number; y: number }) {
  if (id === "none") return null;
  if (id === "monocle") return <group><mesh position={[0.2, y, z]}><torusGeometry args={[0.15, 0.022, 8, 24]} /><meshStandardMaterial color="#d4a73a" metalness={0.8} roughness={0.25} /></mesh><mesh position={[0.2, y, z]}><circleGeometry args={[0.145, 24]} /><meshStandardMaterial color="#bfe6ff" transparent opacity={0.22} /></mesh><mesh position={[0.34, y - 0.25, z]} rotation={[0, 0, -0.1]}><cylinderGeometry args={[0.006, 0.006, 0.5, 6]} /><meshStandardMaterial color="#d4a73a" metalness={0.8} /></mesh></group>;
  const dark = id === "sun" || id === "shades" || id === "sunglasses" || id === "visor";
  const g = (x: number) => <mesh key={x} position={[x, y, z]}><torusGeometry args={[0.13, 0.02, 8, 24]} /><meshStandardMaterial color="var(--bg-2)" /></mesh>;
  const lens = (x: number) => <mesh key={"l" + x} position={[x, y, z]}><circleGeometry args={[0.125, 24]} /><meshStandardMaterial color={dark ? "#111" : "#bfe6ff"} transparent opacity={dark ? 0.9 : 0.25} /></mesh>;
  return <>{g(-0.2)}{g(0.2)}{lens(-0.2)}{lens(0.2)}<mesh position={[0, y, z]}><boxGeometry args={[0.12, 0.02, 0.02]} /><meshStandardMaterial color="var(--bg-2)" /></mesh></>;
}

type OShape = { t: "band"; r: number; t0: number; sy?: number } | { t: "box"; w: number; h: number; d: number };
/** Clothes that fit a body: a shell over the lower torso plus details per outfit id. Local coords: body centre at origin. */
function Outfit({ id, c, c2, shape }: { id: string; c: string; c2: string; shape: OShape }) {
  if (!id || id === "none") return null;
  const band = shape.t === "band";
  const R = band ? shape.r * 1.035 : 0;
  const sy = band ? shape.sy ?? 1 : 1;
  const yT = band ? Math.cos(shape.t0) * R * sy : shape.h * 0.22;
  const yB = band ? -R * sy : -shape.h * 0.5;
  const H = yT - yB;
  const wAt = (y: number) => (band ? Math.sqrt(Math.max(0.0001, R * R - (y / sy) * (y / sy))) : shape.w * 0.53);
  const zAt = (y: number) => (band ? Math.sqrt(Math.max(0.0001, R * R - (y / sy) * (y / sy))) : shape.d * 0.53) + 0.006;
  const half = (y: number) => (band ? wAt(y) : shape.w * 0.53);
  const dk = shade(c, -0.28), lt = shade(c, 0.2);
  const sh = band
    ? <mesh scale={[1, sy, 1]}><sphereGeometry args={[R, 40, 24, 0, Math.PI * 2, shape.t0, Math.PI - shape.t0]} />{mat(c, { side: THREE.DoubleSide, roughness: 0.75 })}</mesh>
    : <RoundedBox args={[shape.w * 1.06, shape.h * 0.72, shape.d * 1.06]} radius={0.035} smoothness={3} position={[0, -shape.h * 0.14, 0]}>{mat(c, { roughness: 0.75 })}</RoundedBox>;
  const yM = yT - H * 0.4;
  const neckR = half(yT) * 0.98;
  const suit = id === "suit" || id === "tux";
  return (
    <group>
      {sh}
      {id === "hoodie" && <>
        <mesh position={[0, yT, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[neckR, neckR * 0.16, 10, 28]} />{mat(c, { roughness: 0.8 })}</mesh>
        <RoundedBox args={[half(yM) * 1.1, H * 0.22, 0.05]} radius={0.02} position={[0, yB + H * 0.28, zAt(yB + H * 0.28)]}>{mat(dk, { roughness: 0.8 })}</RoundedBox>
        {[-0.1, 0.1].map((x) => <mesh key={x} position={[x * half(yM), yT - H * 0.2, zAt(yT - H * 0.2) + 0.01]}><cylinderGeometry args={[0.012, 0.012, H * 0.28, 6]} />{mat(c2)}</mesh>)}
      </>}
      {id === "sweater" && <>
        <mesh position={[0, yT, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[neckR, neckR * 0.1, 10, 28]} />{mat(dk, { roughness: 0.9 })}</mesh>
        <mesh position={[0, yM, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[half(yM) * 1.005, 0.025, 8, 36]} />{mat(c2)}</mesh>
        <mesh position={[0, yB + H * 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[half(yB + H * 0.1) * 1.005, 0.03, 8, 36]} />{mat(dk)}</mesh>
      </>}
      {id === "tee" && <RoundedBox args={[half(yM) * 0.42, half(yM) * 0.42, 0.03]} radius={0.04} position={[0, yM - H * 0.1, zAt(yM - H * 0.1)]}>{mat(c2)}</RoundedBox>}
      {id === "overalls" && <>
        <RoundedBox args={[half(yM) * 0.9, H * 0.4, 0.04]} radius={0.03} position={[0, yM - H * 0.12, zAt(yM - H * 0.12)]}>{mat(lt, { roughness: 0.8 })}</RoundedBox>
        {[-1, 1].map((sx) => <mesh key={sx} position={[sx * half(yT) * 0.5, yT - H * 0.02, zAt(yT) - 0.02]} rotation={[0, 0, sx * -0.08]}><boxGeometry args={[0.07, H * 0.42, 0.035]} />{mat(lt)}</mesh>)}
        {[-1, 1].map((sx) => <mesh key={"b" + sx} position={[sx * half(yT) * 0.5, yT - H * 0.2, zAt(yT - H * 0.2) + 0.02]}><sphereGeometry args={[0.032, 10, 10]} />{mat(c2, { metalness: 0.7 })}</mesh>)}
      </>}
      {suit && <>
        <mesh position={[0, yT - H * 0.28, zAt(yT - H * 0.28) + 0.004]}><boxGeometry args={[half(yM) * 0.42, H * 0.55, 0.012]} />{mat("#fafafa", { roughness: 0.6 })}</mesh>
        {[-1, 1].map((sx) => <mesh key={sx} position={[sx * half(yM) * 0.34, yT - H * 0.22, zAt(yT - H * 0.22) + 0.014]} rotation={[0, 0, sx * 0.42]}><boxGeometry args={[half(yM) * 0.2, H * 0.5, 0.02]} />{mat(dk, { roughness: 0.7 })}</mesh>)}
        {id === "suit" ? <mesh position={[0, yT - H * 0.3, zAt(yT - H * 0.3) + 0.02]}><boxGeometry args={[half(yM) * 0.1, H * 0.42, 0.012]} />{mat(c2)}</mesh> : <group position={[0, yT - H * 0.07, zAt(yT - H * 0.07) + 0.03]}>
          <mesh position={[-0.07, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.06, 0.12, 4]} />{mat(c2)}</mesh><mesh position={[0.07, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.06, 0.12, 4]} />{mat(c2)}</mesh><mesh><sphereGeometry args={[0.03, 10, 10]} />{mat(c2)}</mesh></group>}
        {[0.12, 0.3].map((f) => <mesh key={f} position={[half(yM) * 0.12, yB + H * f, zAt(yB + H * f) + 0.006]}><sphereGeometry args={[0.022, 8, 8]} />{mat("#e8c75a", { metalness: 0.8 })}</mesh>)}
      </>}
    </group>
  );
}

/** Pixel-style face made of square dots, for the pixel characters. */
function PixFace({ expr, color, z, y = 0, gap = 0.17, u = 0.085, eyes }: { expr: string; color: string; z: number; y?: number; gap?: number; u?: number; eyes: React.RefObject<Group | null> }) {
  const b = (x: number, yy: number, w: number, h: number, col = color, k?: string) => <mesh key={k ?? `${x}${yy}${w}`} position={[x, yy, z]}><boxGeometry args={[w, h, 0.02]} /><meshBasicMaterial color={col} /></mesh>;
  let L: React.ReactNode, R: React.ReactNode;
  if (expr === "sleepy") { L = b(-gap, y, u * 1.5, u * 0.35); R = b(gap, y, u * 1.5, u * 0.35); }
  else if (expr === "wow") { L = b(-gap, y, u * 1.7, u * 1.7); R = b(gap, y, u * 1.7, u * 1.7); }
  else if (expr === "love") { L = b(-gap, y, u * 1.4, u * 1.4, "#ff5c7a"); R = b(gap, y, u * 1.4, u * 1.4, "#ff5c7a"); }
  else if (expr === "cool") { L = b(0, y, gap * 2 + u * 2.4, u * 1.1); R = null; }
  else if (expr === "wink") { L = b(-gap, y, u, u * 1.3); R = b(gap, y, u * 1.5, u * 0.35); }
  else if (expr === "focus") { L = b(-gap, y, u * 1.4, u * 0.6); R = b(gap, y, u * 1.4, u * 0.6); }
  else if (expr === "calm") { L = b(-gap, y, u * 0.9, u * 0.9); R = b(gap, y, u * 0.9, u * 0.9); }
  else { L = b(-gap, y, u, u * 1.4); R = b(gap, y, u, u * 1.4); }
  const my = y - u * 2.1;
  const mouth = expr === "wow" ? b(0, my, u * 1.2, u * 1.2) : expr === "sleepy" ? b(0, my, u * 1.1, u * 0.35) : <>{b(-u * 1.1, my + u * 0.45, u * 0.7, u * 0.7, color, "m1")}{b(0, my, u * 1.5, u * 0.7, color, "m2")}{b(u * 1.1, my + u * 0.45, u * 0.7, u * 0.7, color, "m3")}</>;
  return <group ref={eyes}>{L}{R}{mouth}</group>;
}

function Character({ p }: { p: P }) {
  const kind = KINDS.includes(p.kind ?? "") ? (p.kind as string) : "human";
  const body = hex(p.bodyColor, AGENT_BODY[kind] ?? "#3d5bd9");
  const glow = hex(p.glowColor, "var(--accent)");
  const dk = shade(body, -0.18), lt = shade(body, 0.45);
  const skin = hex(p.skin, SKIN[1]), hair = hex(p.hair, "#4a2e1d");
  const top = hex(p.topColor, "#3d5bd9"), bot = hex(p.bottomColor, "#2a2f45"), shoe = hex(p.shoesColor, "var(--fg-1)");
  const expr = p.expr ?? "happy";
  const anim = p.anim ?? "idle";
  const speed = Math.max(0.25, Math.min(3, parseFloat(p.speed ?? "1") || 1));
  const H = HEAD[kind];
  const root = useRef<Group>(null), head = useRef<Group>(null), aL = useRef<Group>(null), aR = useRef<Group>(null), lL = useRef<Group>(null), lR = useRef<Group>(null), eyes = useRef<Group>(null), ant = useRef<THREE.Mesh>(null), tail = useRef<Group>(null), spin = useRef<Group>(null);
  const reduce = useMemo(() => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  useFrame(({ clock }) => {
    const t = reduce ? 0 : clock.elapsedTime * speed;
    const q = pose(anim, t);
    if (root.current) { root.current.position.set(q.px, q.y, 0); root.current.rotation.set(q.rx, 0, q.rz); root.current.scale.setScalar(q.sc); }
    if (spin.current) spin.current.rotation.y = q.ry + ((parseFloat(p.yaw ?? "0") || 0) * Math.PI) / 180;
    if (head.current) head.current.rotation.set(q.hx, q.hy, q.hz);
    if (aL.current) aL.current.rotation.set(q.alx, 0, -q.al);
    if (aR.current) aR.current.rotation.set(q.arx, 0, q.ar);
    if (lL.current) lL.current.rotation.x = q.ll;
    if (lR.current) lR.current.rotation.x = q.lr;
    if (eyes.current) { eyes.current.scale.y = q.blink; eyes.current.position.x = q.eyeX; }
    if (ant.current) (ant.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + 1.6 * q.glow;
    if (tail.current) tail.current.rotation.y = q.tail;
  });
  const hatId = p.hat ?? "none", glId = p.glasses ?? "none", acc = p.acc ?? "none";
  const hatC = hex(p.hatColor, "#d94f4f"), accC = hex(p.accColor, "#f0b429");
  const plate = "#14161f";
  const outId = p.outfit ?? "none", outC = hex(p.outfitColor, "#3d5bd9"), outT = hex(p.trimColor, "#f0b429");
  const ink = "var(--bg-2)";
  const emis = (c: string) => ({ color: c, emissive: c, emissiveIntensity: 1.2 });
  const arm = (ref: React.RefObject<Group | null>, x: number, color: string, hand: string, len = 0.62, r = 0.1) => (
    <group ref={ref} position={[x, 1.55, 0]}>
      <mesh position={[0, -len / 2, 0]}><capsuleGeometry args={[r, len - r * 2, 8, 16]} />{mat(color)}</mesh>
      <mesh position={[0, -len, 0]}><sphereGeometry args={[r * 1.3, 16, 16]} />{mat(hand)}</mesh>
    </group>
  );
  const leg = (ref: React.RefObject<Group | null>, x: number, color: string, foot: string, len = 0.9, r = 0.11) => (
    <group ref={ref} position={[x, 0.95, 0]}>
      <mesh position={[0, -len / 2 + 0.05, 0]}><capsuleGeometry args={[r, len - r * 2 - 0.1, 8, 16]} />{mat(color)}</mesh>
      <mesh position={[0, -len + 0.04, 0.07]} scale={[1, 0.7, 1.5]}><sphereGeometry args={[r * 1.6, 16, 16]} />{mat(foot)}</mesh>
    </group>
  );

  let bodyJsx: React.ReactNode, headJsx: React.ReactNode;
  const screenFace = (zf: number, yy: number, gap = 0.18, sz = 1) => (
    <group ref={eyes} position={[0, 0, 0]}><Eyes expr={expr} color={glow} gap={gap} y={yy} z={zf} size={sz} /></group>
  );
  if (kind === "human") {
    bodyJsx = <>
      <mesh position={[0, 1.45, 0]}><capsuleGeometry args={[0.3, 0.55, 8, 20]} />{mat(top, { roughness: 0.7 })}</mesh>
      {arm(aL, -0.42, top, skin, 0.62, 0.09)}{arm(aR, 0.42, top, skin, 0.62, 0.09)}
      {leg(lL, -0.15, bot, shoe, 0.95, 0.12)}{leg(lR, 0.15, bot, shoe, 0.95, 0.12)}
    </>;
    headJsx = <>
      <mesh><sphereGeometry args={[H.r, 32, 32]} />{mat(skin, { roughness: 0.6 })}</mesh>
      <mesh position={[0, 0.08, -0.03]} scale={[1.04, 1, 1.02]}><sphereGeometry args={[H.r, 32, 24, 0, Math.PI * 2, 0, Math.PI / 2.1]} />{mat(hair, { roughness: 0.8 })}</mesh>
      <group ref={eyes}><mesh position={[-0.15, 0.03, H.r - 0.03]} scale={[1, 1.3, 0.6]}><sphereGeometry args={[0.045, 12, 12]} /><meshBasicMaterial color="var(--bg-2)" /></mesh><mesh position={[0.15, 0.03, H.r - 0.03]} scale={[1, 1.3, 0.6]}><sphereGeometry args={[0.045, 12, 12]} /><meshBasicMaterial color="var(--bg-2)" /></mesh></group>
      <Mouth expr="happy" y={-0.14} z={H.r - 0.04} color="#7a3b3b" />
    </>;
  } else if (kind === "bolt" || kind === "catbot") {
    bodyJsx = <>
      <RoundedBox args={[0.78, 1.0, 0.6]} radius={0.24} smoothness={4} position={[0, 1.3, 0]}>{mat(body)}</RoundedBox>
      <mesh position={[0, 1.3, 0.31]}><sphereGeometry args={[0.1, 16, 16]} />{<meshStandardMaterial {...emis(glow)} />}</mesh>
      {arm(aL, -0.5, dk, body, 0.6, 0.085)}{arm(aR, 0.5, dk, body, 0.6, 0.085)}
      {leg(lL, -0.2, dk, body, 0.9, 0.1)}{leg(lR, 0.2, dk, body, 0.9, 0.1)}
      {kind === "catbot" && <group ref={tail} position={[0, 1.0, -0.3]}><mesh position={[0, 0.2, -0.3]} rotation={[0.9, 0, 0]}><capsuleGeometry args={[0.06, 0.6, 8, 12]} />{mat(dk)}</mesh></group>}
    </>;
    headJsx = <>
      <RoundedBox args={[1.0, 0.86, 0.8]} radius={0.3} smoothness={4}>{mat(body)}</RoundedBox>
      <RoundedBox args={[0.8, 0.62, 0.1]} radius={0.2} smoothness={4} position={[0, -0.01, 0.38]}>{mat(plate, { roughness: 0.15, metalness: 0.4 })}</RoundedBox>
      {screenFace(0.45, 0.05, 0.19)}<Mouth expr={expr} y={-0.12} z={0.45} color={glow} />
      <mesh position={[-0.55, 0, 0]}><sphereGeometry args={[0.11, 16, 16]} />{mat(dk)}</mesh><mesh position={[0.55, 0, 0]}><sphereGeometry args={[0.11, 16, 16]} />{mat(dk)}</mesh>
      {kind === "bolt" ? <><mesh position={[0, 0.58, 0]}><cylinderGeometry args={[0.02, 0.02, 0.3, 8]} />{mat(dk)}</mesh><mesh ref={ant} position={[0, 0.78, 0]}><sphereGeometry args={[0.09, 16, 16]} /><meshStandardMaterial {...emis(glow)} /></mesh></> : <>
        <mesh position={[-0.33, 0.52, 0]} rotation={[0, 0, 0.3]}><coneGeometry args={[0.2, 0.36, 4]} />{mat(body)}</mesh><mesh position={[0.33, 0.52, 0]} rotation={[0, 0, -0.3]}><coneGeometry args={[0.2, 0.36, 4]} />{mat(body)}</mesh>
        <mesh position={[-0.33, 0.5, 0.06]} rotation={[0, 0, 0.3]}><coneGeometry args={[0.1, 0.22, 4]} /><meshStandardMaterial color="#ff9fb2" /></mesh><mesh position={[0.33, 0.5, 0.06]} rotation={[0, 0, -0.3]}><coneGeometry args={[0.1, 0.22, 4]} /><meshStandardMaterial color="#ff9fb2" /></mesh>
        <mesh ref={ant} position={[0, -0.5, 0.35]}><sphereGeometry args={[0.07, 12, 12]} /><meshStandardMaterial {...emis(accC)} /></mesh></>}
    </>;
  } else if (kind === "blob") {
    bodyJsx = <>
      <mesh position={[-0.28, 0.14, 0.08]}><sphereGeometry args={[0.2, 16, 16]} />{mat(dk)}</mesh><mesh position={[0.28, 0.14, 0.08]}><sphereGeometry args={[0.2, 16, 16]} />{mat(dk)}</mesh>
      <group ref={lL} position={[-0.28, 0.2, 0]} /><group ref={lR} position={[0.28, 0.2, 0]} />
      {arm(aL, -0.72, dk, dk, 0.42, 0.11)}{arm(aR, 0.72, dk, dk, 0.42, 0.11)}
    </>;
    headJsx = <>
      <mesh scale={[1, 1.12, 0.95]}><sphereGeometry args={[H.r + 0.2, 40, 32]} />{mat(body, { roughness: 0.2 })}</mesh>
      <mesh position={[-0.28, 0.3, 0.5]} scale={[1, 0.6, 0.5]}><sphereGeometry args={[0.18, 16, 16]} /><meshBasicMaterial color="#fff" transparent opacity={0.35} /></mesh>
      <group ref={eyes}><Eyes expr={expr} color="var(--bg-2)" gap={0.24} y={0.08} z={0.77} size={1.5} /></group>
      <Mouth expr={expr} y={-0.1} z={0.78} color="var(--bg-2)" />
      <mesh position={[-0.48, -0.1, 0.62]} scale={[1, 0.6, 0.3]}><sphereGeometry args={[0.1, 12, 12]} /><meshBasicMaterial color="#ff7a8a" transparent opacity={0.5} /></mesh><mesh position={[0.48, -0.1, 0.62]} scale={[1, 0.6, 0.3]}><sphereGeometry args={[0.1, 12, 12]} /><meshBasicMaterial color="#ff7a8a" transparent opacity={0.5} /></mesh>
      <mesh ref={ant} position={[0, 0.85, 0]} scale={[0.7, 1.3, 0.7]}><sphereGeometry args={[0.12, 16, 16]} /><meshStandardMaterial {...emis(glow)} /></mesh>
    </>;
  } else if (kind === "chibi") {
    bodyJsx = <>
      <RoundedBox args={[0.6, 0.7, 0.45]} radius={0.2} smoothness={4} position={[0, 1.25, 0]}>{mat(body)}</RoundedBox>
      {arm(aL, -0.4, skin, skin, 0.5, 0.075)}{arm(aR, 0.4, skin, skin, 0.5, 0.075)}
      {leg(lL, -0.15, hair, dk, 0.85, 0.09)}{leg(lR, 0.15, hair, dk, 0.85, 0.09)}
    </>;
    headJsx = <>
      <mesh><sphereGeometry args={[H.r, 40, 32]} />{mat(skin, { roughness: 0.55 })}</mesh>
      <mesh position={[0, 0.06, -0.04]} scale={[1.05, 1, 1.05]}><sphereGeometry args={[H.r, 32, 24, 0, Math.PI * 2, 0, Math.PI / 1.9]} />{mat(hair, { roughness: 0.7 })}</mesh>
      <group ref={eyes}><mesh position={[-0.2, -0.02, H.r - 0.06]} scale={[1, 1.3, 0.5]}><sphereGeometry args={[0.1, 20, 20]} /><meshBasicMaterial color="var(--bg-2)" /></mesh><mesh position={[0.2, -0.02, H.r - 0.06]} scale={[1, 1.3, 0.5]}><sphereGeometry args={[0.1, 20, 20]} /><meshBasicMaterial color="var(--bg-2)" /></mesh><mesh position={[-0.17, 0.03, H.r + 0.01]}><sphereGeometry args={[0.03, 8, 8]} /><meshBasicMaterial color="#fff" /></mesh><mesh position={[0.23, 0.03, H.r + 0.01]}><sphereGeometry args={[0.03, 8, 8]} /><meshBasicMaterial color="#fff" /></mesh></group>
      <Mouth expr="happy" y={-0.2} z={H.r - 0.06} color="var(--bg-2)" />
      <mesh position={[0, 0.12, 0]} rotation={[0, 0, 0]}><torusGeometry args={[0.66, 0.045, 8, 32, Math.PI]} />{mat(glow)}</mesh>
      <mesh position={[-0.66, -0.02, 0]}><sphereGeometry args={[0.15, 16, 16]} />{mat(glow)}</mesh><mesh position={[0.66, -0.02, 0]}><sphereGeometry args={[0.15, 16, 16]} />{mat(glow)}</mesh>
      <mesh ref={ant} position={[-0.5, -0.32, 0.25]}><sphereGeometry args={[0.05, 12, 12]} /><meshStandardMaterial {...emis("#ffffff")} /></mesh>
    </>;
  } else if (kind === "dotty") {
    bodyJsx = <>
      <group ref={aL} position={[-0.8, 0.95, 0]}><mesh position={[-0.04, -0.14, 0]}><sphereGeometry args={[0.16, 16, 16]} />{mat(dk)}</mesh></group>
      <group ref={aR} position={[0.8, 0.95, 0]}><mesh position={[0.04, -0.14, 0]}><sphereGeometry args={[0.16, 16, 16]} />{mat(dk)}</mesh></group>
      <group ref={lL} position={[-0.3, 0.3, 0]}><mesh position={[0, -0.14, 0.06]} scale={[1, 0.6, 1.4]}><sphereGeometry args={[0.17, 16, 16]} />{mat(dk)}</mesh></group>
      <group ref={lR} position={[0.3, 0.3, 0]}><mesh position={[0, -0.14, 0.06]} scale={[1, 0.6, 1.4]}><sphereGeometry args={[0.17, 16, 16]} />{mat(dk)}</mesh></group>
    </>;
    headJsx = <>
      <mesh scale={[1, 0.97, 0.96]}><sphereGeometry args={[H.r, 48, 40]} />{mat(body, { roughness: 0.18, metalness: 0.0 })}</mesh>
      <mesh position={[-0.28, 0.4, 0.55]} scale={[1, 0.6, 0.4]}><sphereGeometry args={[0.18, 16, 12]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.28} /></mesh>
      <group ref={eyes}><Eyes expr={expr} color={ink} ink={ink} gap={0.25} y={0.06} z={0.75} size={1.5} /></group>
      <mesh position={[-0.46, -0.08, 0.6]} scale={[1, 0.6, 0.3]}><sphereGeometry args={[0.1, 12, 12]} /><meshBasicMaterial color={glow} transparent opacity={0.55} /></mesh><mesh position={[0.46, -0.08, 0.6]} scale={[1, 0.6, 0.3]}><sphereGeometry args={[0.1, 12, 12]} /><meshBasicMaterial color={glow} transparent opacity={0.55} /></mesh>
      <Mouth expr={expr === "happy" ? "happy" : expr} y={-0.14} z={0.78} color={ink} />
      <Outfit id={outId} c={outC} c2={outT} shape={{ t: "band", r: H.r, t0: Math.PI * 0.64, sy: 0.97 }} />
      <mesh ref={ant} position={[0, 0, -0.5]} visible={false}><sphereGeometry args={[0.01, 4, 4]} /><meshStandardMaterial {...emis(glow)} /></mesh>
    </>;
  } else if (kind === "pinchy") {
    const bx = (x: number, y: number, z: number, w: number, h: number, d: number, col: string, k: string | number) => <mesh key={k} position={[x, y, z]}><boxGeometry args={[w, h, d]} />{mat(col, { roughness: 0.55, flatShading: true })}</mesh>;
    const claw = (sx: number) => <>{bx(sx * 0.14, -0.38, 0, 0.18, 0.3, 0.18, body, "a")}{bx(sx * 0.14, -0.62, 0.0, 0.34, 0.2, 0.2, body, "b")}{bx(sx * 0.0, -0.78, 0, 0.14, 0.14, 0.2, body, "c")}{bx(sx * 0.28, -0.78, 0, 0.14, 0.14, 0.2, body, "d")}</>;
    bodyJsx = <>
      <group ref={aL} position={[-0.78, 1.05, 0]}>{claw(-1)}</group><group ref={aR} position={[0.78, 1.05, 0]}>{claw(1)}</group>
      <group ref={lL} position={[-0.3, 0.38, 0]}>{[-0.14, 0.14].map((z, i) => bx(0, -0.1, z, 0.16, 0.26, 0.1, dk, i))}</group>
      <group ref={lR} position={[0.3, 0.38, 0]}>{[-0.14, 0.14].map((z, i) => bx(0, -0.1, z, 0.16, 0.26, 0.1, dk, i))}</group>
    </>;
    headJsx = <>
      <RoundedBox args={[1.3, 0.78, 0.72]} radius={0.05} smoothness={2}>{mat(body, { roughness: 0.5 })}</RoundedBox>
      {bx(0, 0.02, 0.37, 1.0, 0.5, 0.04, plate, "pl")}
      {bx(0, 0.4, 0, 1.3, 0.06, 0.72, shade(body, 0.2), "top")}
      {bx(-0.36, 0.5, 0.05, 0.12, 0.22, 0.12, dk, "e1")}{bx(0.36, 0.5, 0.05, 0.12, 0.22, 0.12, dk, "e2")}
      <mesh ref={ant} position={[-0.36, 0.64, 0.05]}><boxGeometry args={[0.14, 0.1, 0.14]} /><meshStandardMaterial {...emis(glow)} /></mesh>
      <mesh position={[0.36, 0.64, 0.05]}><boxGeometry args={[0.14, 0.1, 0.14]} /><meshStandardMaterial {...emis(glow)} /></mesh>
      <PixFace expr={expr} color={glow} z={0.4} y={0.07} gap={0.26} u={0.1} eyes={eyes} />
      <Outfit id={outId} c={outC} c2={outT} shape={{ t: "box", w: 1.3, h: 0.78, d: 0.72 }} />
    </>;
  } else if (kind === "bitpet" || kind === "gizmo") {
    const g = kind === "gizmo";
    const bx = (x: number, y: number, z: number, w: number, h: number, d: number, col: string, k: string | number) => <mesh key={k} position={[x, y, z]}><boxGeometry args={[w, h, d]} />{mat(col, { roughness: 0.5, flatShading: true })}</mesh>;
    bodyJsx = <>
      <RoundedBox args={[0.52, 0.44, 0.44]} radius={0.04} smoothness={2} position={[0, 0.5, 0]}>{mat(body, { roughness: 0.5 })}</RoundedBox>
      {bx(0, 0.5, 0.23, 0.2, 0.16, 0.02, glow, "core")}
      <group ref={aL} position={[-0.32, 0.6, 0]}>{bx(-0.04, -0.12, 0, 0.1, 0.26, 0.1, dk, "a")}</group><group ref={aR} position={[0.32, 0.6, 0]}>{bx(0.04, -0.12, 0, 0.1, 0.26, 0.1, dk, "a")}</group>
      <group ref={lL} position={[-0.14, 0.3, 0]}>{bx(0, -0.1, 0.03, 0.14, 0.22, 0.2, dk, "l")}</group><group ref={lR} position={[0.14, 0.3, 0]}>{bx(0, -0.1, 0.03, 0.14, 0.22, 0.2, dk, "l")}</group>
      <group position={[0, 0.5, 0]}><Outfit id={outId} c={outC} c2={outT} shape={{ t: "box", w: 0.52, h: 0.44, d: 0.44 }} /></group>
    </>;
    headJsx = <>
      <RoundedBox args={[0.96, 0.78, 0.72]} radius={0.07} smoothness={2}>{mat(body, { roughness: 0.45 })}</RoundedBox>
      {bx(0, -0.01, 0.37, 0.76, 0.54, 0.04, plate, "pl")}
      {bx(-0.52, 0, 0, 0.1, 0.24, 0.24, dk, "ea1")}{bx(0.52, 0, 0, 0.1, 0.24, 0.24, dk, "ea2")}
      {g ? <><mesh position={[0, 0.0, 0.4]}><circleGeometry args={[0.24, 24]} /><meshBasicMaterial color={glow} /></mesh><group ref={eyes}><mesh position={[0, 0, 0.41]}><circleGeometry args={[0.12, 20]} /><meshBasicMaterial color={ink} /></mesh><mesh position={[0.05, 0.05, 0.415]}><circleGeometry args={[0.04, 12]} /><meshBasicMaterial color="#fff" /></mesh></group>
        <mesh position={[0, -0.64, 0.05]}><sphereGeometry args={[0.2, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />{mat(dk)}</mesh></>
        : <><PixFace expr={expr} color={glow} z={0.4} y={0.06} gap={0.2} u={0.085} eyes={eyes} />
        {bx(-0.3, 0.46, 0, 0.14, 0.2, 0.14, body, "h1")}{bx(0.3, 0.46, 0, 0.14, 0.2, 0.14, body, "h2")}</>}
      {bx(0, 0.46, 0, 0.04, 0.2, 0.04, dk, "stem")}
      <mesh ref={ant} position={[0, 0.62, 0]}><boxGeometry args={[0.1, 0.1, 0.1]} /><meshStandardMaterial {...emis(glow)} /></mesh>
    </>;
  } else if (kind === "fluff" || kind === "bun") {
    const bun = kind === "bun";
    const light = shade(body, 0.35), pad = bun ? "#ffb3c7" : "#cfe0f2";
    bodyJsx = <>
      <mesh position={[0, 0.88, 0]} scale={[1, 1.04, 0.92]}><sphereGeometry args={[0.76, 40, 32]} />{mat(body, { roughness: 0.95 })}</mesh>
      {outId === "none" && <mesh position={[0, 0.78, 0.56]} scale={[1, 1.1, 0.5]}><sphereGeometry args={[0.46, 28, 20]} />{mat(light, { roughness: 1 })}</mesh>}
      <group position={[0, 0.88, 0]}><Outfit id={outId} c={outC} c2={outT} shape={{ t: "band", r: 0.76, t0: Math.PI * 0.36, sy: 1.04 }} /></group>
      {[-1, 1].map((sx) => <group key={sx} ref={sx < 0 ? aL : aR} position={[sx * 0.74, 1.35, 0]}><mesh position={[sx * 0.1, -0.34, 0]} scale={[1, 1.5, 1]}><sphereGeometry args={[0.22, 20, 16]} />{mat(body, { roughness: 0.95 })}</mesh>{outId !== "none" && outId !== "tux" && outId !== "suit" && <mesh position={[sx * 0.1, -0.14, 0]}><sphereGeometry args={[0.235, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2.6]} />{mat(outC, { roughness: 0.8 })}</mesh>}</group>)}
      {[-1, 1].map((sx) => <group key={"l" + sx} ref={sx < 0 ? lL : lR} position={[sx * 0.34, 0.5, 0]}><mesh position={[0, -0.28, 0.1]} scale={[1.05, 0.65, 1.5]}><sphereGeometry args={[0.24, 20, 16]} />{mat(body, { roughness: 0.95 })}</mesh><mesh position={[0, -0.34, 0.3]} scale={[1, 0.5, 0.6]}><sphereGeometry args={[0.14, 12, 10]} />{mat(pad)}</mesh></group>)}
      {bun && <group ref={tail} position={[0, 0.6, -0.7]}><mesh><sphereGeometry args={[0.2, 16, 12]} />{mat("#ffffff", { roughness: 1 })}</mesh></group>}
    </>;
    headJsx = <>
      <mesh scale={[1.06, 1, 0.98]}><sphereGeometry args={[H.r, 40, 32]} />{mat(body, { roughness: 0.95 })}</mesh>
      <mesh position={[0, -0.06, 0.3]} scale={[1, 0.82, 0.6]}><sphereGeometry args={[0.46, 28, 20]} />{mat(light, { roughness: 1 })}</mesh>
      {bun ? <>{[-1, 1].map((sx) => <group key={sx} position={[sx * 0.22, 0.5, 0]} rotation={[0, 0, sx * -0.16]}><mesh position={[0, 0.34, 0]} scale={[0.5, 1.7, 0.4]}><sphereGeometry args={[0.2, 16, 16]} />{mat(body, { roughness: 0.95 })}</mesh><mesh position={[0, 0.34, 0.05]} scale={[0.28, 1.4, 0.2]}><sphereGeometry args={[0.2, 12, 12]} />{mat("#ffb3c7")}</mesh></group>)}</> : <>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <mesh key={i} position={[(i - 3) * 0.14, 0.5 + 0.04 * Math.cos((i - 3) * 0.5), 0.06]} rotation={[0.1, 0, (i - 3) * -0.2]}><coneGeometry args={[0.09, 0.26 - Math.abs(i - 3) * 0.02, 8]} />{mat(body, { roughness: 1 })}</mesh>)}
        {[-1, 1].map((sx) => <mesh key={"c" + sx} position={[sx * 0.58, -0.12, 0.08]} rotation={[0, 0, sx * -1.9]}><coneGeometry args={[0.12, 0.3, 8]} />{mat(body, { roughness: 1 })}</mesh>)}</>}
      <group ref={eyes}><Eyes expr={expr} color={ink} ink={ink} gap={0.2} y={0.06} z={0.62} size={1.35} /></group>
      <mesh position={[0, -0.04, 0.64]} scale={[1.2, 0.8, 0.7]}><sphereGeometry args={[0.06, 12, 12]} />{mat(bun ? "#ff8fb0" : "#35384a", { roughness: 0.3 })}</mesh>
      <Mouth expr={expr} y={-0.16} z={0.62} color={ink} />
      <mesh ref={ant} position={[0, 0, -0.5]} visible={false}><sphereGeometry args={[0.01, 4, 4]} /><meshStandardMaterial {...emis(glow)} /></mesh>
    </>;
  } else if (kind === "orb") {
    bodyJsx = <>
      {arm(aL, -0.85, dk, dk, 0.0001, 0.14)}{arm(aR, 0.85, dk, dk, 0.0001, 0.14)}
      <mesh position={[0, 0.55, 0]}><coneGeometry args={[0.28, 0.5, 20, 1, true]} /><meshBasicMaterial color={glow} transparent opacity={0.3} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22, 0.025, 8, 24]} /><meshBasicMaterial color={glow} /></mesh>
      <group ref={lL} /><group ref={lR} />
    </>;
    headJsx = <>
      <mesh><sphereGeometry args={[H.r, 48, 40]} />{mat(body, { roughness: 0.15, metalness: 0.3 })}</mesh>
      <mesh position={[0, -0.02, 0.28]} scale={[1, 0.72, 0.6]}><sphereGeometry args={[0.55, 32, 24]} />{mat(plate, { roughness: 0.1, metalness: 0.5 })}</mesh>
      {screenFace(0.58, 0.05, 0.2, 1.1)}<Mouth expr={expr} y={-0.14} z={0.58} color={glow} />
      <mesh rotation={[Math.PI / 2 - 0.2, 0, 0.1]}><torusGeometry args={[1.0, 0.03, 8, 64]} /><meshStandardMaterial {...emis(glow)} /></mesh>
      <mesh ref={ant} position={[0, 0.84, 0]}><sphereGeometry args={[0.08, 16, 16]} /><meshStandardMaterial {...emis(glow)} /></mesh>
    </>;
  } else if (kind === "cube") {
    bodyJsx = <>
      <RoundedBox args={[0.6, 0.85, 0.5]} radius={0.06} smoothness={3} position={[0, 1.3, 0]}>{mat(dk)}</RoundedBox>
      <mesh position={[0, 1.4, 0.26]}><boxGeometry args={[0.36, 0.16, 0.02]} /><meshBasicMaterial color={glow} /></mesh>
      {arm(aL, -0.42, dk, body, 0.65, 0.07)}{arm(aR, 0.42, dk, body, 0.65, 0.07)}
      {leg(lL, -0.16, dk, body, 0.9, 0.07)}{leg(lR, 0.16, dk, body, 0.9, 0.07)}
    </>;
    headJsx = <>
      <RoundedBox args={[0.92, 0.92, 0.92]} radius={0.08} smoothness={3}>{mat(body)}</RoundedBox>
      <mesh position={[0, 0, 0.47]}><planeGeometry args={[0.74, 0.7]} /><meshBasicMaterial color={plate} /></mesh>
      <group ref={eyes}>{[[-0.2, 0.1], [0.2, 0.1]].map(([x, y], i) => <mesh key={i} position={[x, y, 0.48]} scale={expr === "sleepy" ? [1.6, 0.3, 1] : expr === "wow" ? [1.5, 1.5, 1] : [1, 1, 1]}><planeGeometry args={[0.14, 0.14]} /><meshBasicMaterial color={glow} /></mesh>)}</group>
      <mesh position={[0, -0.15, 0.48]}><planeGeometry args={[0.32, 0.05]} /><meshBasicMaterial color={glow} /></mesh>
      <mesh position={[0, 0.56, 0]}><cylinderGeometry args={[0.02, 0.02, 0.2, 8]} />{mat(dk)}</mesh>
      <mesh ref={ant} position={[0, 0.7, 0]}><boxGeometry args={[0.14, 0.12, 0.14]} /><meshStandardMaterial {...emis(glow)} /></mesh>
    </>;
  } else {
    bodyJsx = <>
      {arm(aL, -0.55, body, body, 0.45, 0.1)}{arm(aR, 0.55, body, body, 0.45, 0.1)}
      <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.62, 0.68, 0.85, 32, 1, true]} />{mat(body, { side: THREE.DoubleSide, roughness: 0.3 })}</mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} position={[Math.sin((i / 6) * 6.283) * 0.45, 0.46, Math.cos((i / 6) * 6.283) * 0.45]}><sphereGeometry args={[0.2, 12, 12]} />{mat(body)}</mesh>)}
      <group ref={lL} /><group ref={lR} />
    </>;
    headJsx = <>
      <mesh scale={[1, 1.05, 0.95]}><sphereGeometry args={[H.r + 0.06, 40, 32]} />{mat(body, { roughness: 0.25 })}</mesh>
      <group ref={eyes}><mesh position={[-0.22, 0.05, 0.58]} scale={[1, 1.4, 0.5]}><sphereGeometry args={[0.1, 16, 16]} /><meshBasicMaterial color="var(--bg-2)" /></mesh><mesh position={[0.22, 0.05, 0.58]} scale={[1, 1.4, 0.5]}><sphereGeometry args={[0.1, 16, 16]} /><meshBasicMaterial color="var(--bg-2)" /></mesh></group>
      <Mouth expr={expr === "happy" ? "wow" : expr} y={-0.16} z={0.62} color="var(--bg-2)" />
      <mesh ref={ant} position={[0, 0.8, 0]} scale={[1, 0.5, 1]}><torusGeometry args={[0.2, 0.03, 8, 24]} /><meshStandardMaterial {...emis(glow)} /></mesh>
    </>;
  }

  const headY = H.y;
  const topY = kind === "pinchy" || kind === "bitpet" || kind === "gizmo" ? 0.4 : H.r * (kind === "cube" ? 1.0 : 1.05);
  const CHIN: Record<string, [number, number]> = { dotty: [-0.5, 0.62], pinchy: [-0.42, 0.4], bitpet: [-0.42, 0.38], gizmo: [-0.42, 0.38], fluff: [-0.5, 0.4], bun: [-0.48, 0.4] };
  const chin = CHIN[kind];
  const zf = kind === "bolt" || kind === "catbot" ? 0.52 : kind === "cube" ? 0.5 : kind === "dotty" ? 0.76 : kind === "pinchy" ? 0.43 : kind === "bitpet" || kind === "gizmo" ? 0.4 : kind === "fluff" || kind === "bun" ? 0.66 : H.r + 0.02;
  return (
    <group ref={spin}>
      <group ref={root}>
        {acc === "cape" && <mesh position={[0, 1.0, -0.4]} rotation={[0.12, 0, 0]}><boxGeometry args={[0.9, 1.2, 0.05]} />{mat(accC)}</mesh>}
        {acc === "backpack" && <RoundedBox args={[0.6, 0.7, 0.28]} radius={0.1} position={[0, 1.35, -0.4]}>{mat(accC)}</RoundedBox>}
        {bodyJsx}
        {acc === "scarf" && <mesh position={[0, 1.78, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[kind === "human" ? 0.26 : 0.34, 0.07, 10, 24]} />{mat(accC)}</mesh>}
        {acc === "necklace" && <mesh position={[0, 1.7, 0.22]} rotation={[0.4, 0, 0]}><torusGeometry args={[0.2, 0.015, 8, 24]} />{mat(accC)}</mesh>}
        <group ref={head} position={[0, headY, 0]}>
          {headJsx}
          <Glasses id={glId} z={zf} y={0.05} />
          <Hat id={hatId} color={hatC} top={topY} />
          {acc === "bowtie" && chin && <group position={[0, chin[0], chin[1]]}><mesh position={[-0.09, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.08, 0.17, 4]} />{mat(accC)}</mesh><mesh position={[0.09, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.08, 0.17, 4]} />{mat(accC)}</mesh><mesh><sphereGeometry args={[0.045, 10, 10]} />{mat(shade(accC, -0.2))}</mesh></group>}
          {acc === "headphones" && <>
            <mesh position={[0, 0.0, 0]} rotation={[0, 0, 0]}><torusGeometry args={[H.r + 0.08, 0.04, 8, 32, Math.PI]} />{mat(accC)}</mesh>
            <mesh position={[-(H.r + 0.08), 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.14, 0.14, 0.1, 20]} />{mat(accC)}</mesh>
            <mesh position={[H.r + 0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.14, 0.14, 0.1, 20]} />{mat(accC)}</mesh></>}
        </group>
      </group>
    </group>
  );
}

const PLUSH_HOST = "https://sdex-studio.vercel.app";
function PlushPet({ id, anim, speed, className, bg, flat, still }: { id: string; anim: string; speed: number; className: string; bg?: string; flat?: boolean; still?: boolean }) {
  const [act, setAct] = useState<"" | "hover" | "click">("");
  const safe = id.replace(/[^a-z0-9]/gi, "");
  const dur = (anim === "float" || anim === "hover" ? 3 : anim === "hop" || anim === "jump" ? 0.9 : anim === "wobble" || anim === "sway" ? 1.6 : 1.8) / speed;
  const name = anim === "none" ? "none" : anim === "float" || anim === "hover" ? "plFloat" : anim === "hop" || anim === "jump" || anim === "cheer" ? "plHop" : anim === "wobble" || anim === "sway" || anim === "wave" ? "plWobble" : "plSquish";
  const selfMoving = flat && !still;
  const react = act === "click" ? "plSpin .7s ease-in-out 1" : act === "hover" ? "plWiggle .5s ease-in-out infinite" : selfMoving || still ? "none" : `${name} ${dur}s ease-in-out infinite`;
  return (
    <div className={className} style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: bg, cursor: "pointer", touchAction: "manipulation" }}
      onPointerEnter={() => setAct((a) => (a === "click" ? a : "hover"))} onPointerLeave={() => setAct((a) => (a === "click" ? a : ""))}
      onClick={() => { setAct("click"); setTimeout(() => setAct(""), 750); }} onDragStart={(e) => e.preventDefault()}>
      <style>{"@keyframes plFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-12%)}}@keyframes plHop{0%,100%{transform:translateY(0) scale(1.05,.93)}40%{transform:translateY(-22%) scale(.96,1.06)}70%{transform:translateY(0) scale(1.06,.92)}}@keyframes plWobble{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}@keyframes plSquish{0%,100%{transform:scale(1,1)}50%{transform:scale(1.07,.92)}}@keyframes plWiggle{0%,100%{transform:rotate(-9deg) scale(1.08)}50%{transform:rotate(9deg) scale(1.08)}}@keyframes plSpin{0%{transform:rotate(0) scale(1)}50%{transform:rotate(180deg) scale(1.18) translateY(-10%)}100%{transform:rotate(360deg) scale(1)}}@media (prefers-reduced-motion:reduce){.pl-img{animation:none!important}}"}</style>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pl-img" src={flat ? `${PLUSH_HOST}/characters/${safe}.${still ? "png" : "svg"}` : `${PLUSH_HOST}/mascots/plush-${safe}.png`} alt="" draggable={false} style={{ maxWidth: "100%", maxHeight: "100%", height: "100%", objectFit: "contain", transformOrigin: "50% 90%", animation: react }} />
    </div>
  );
}

class GlGuard extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch() { /* WebGL missing or lost: show the 2D fallback */ }
  render() { return this.state.bad ? this.props.fallback : this.props.children; }
}
let glOk: boolean | null = null;
function hasWebGL(): boolean {
  if (glOk !== null) return glOk;
  try { const c = document.createElement("canvas"); glOk = Boolean(c.getContext("webgl2") || c.getContext("webgl")); } catch { glOk = false; }
  return glOk;
}
const REACT_HOVER = "cheer", REACT_CLICK = "twirl";
export default function Mascot3D({ props, interactive = true, className = "", bg }: { props: P; interactive?: boolean; className?: string; bg?: string }) {
  const [act, setAct] = useState<"" | "hover" | "click">("");
  if (props.kind === "flat") return <PlushPet flat still={props.still === "1"} id={props.flat ?? "clawd"} anim={props.anim ?? "bounce"} speed={Math.max(0.25, Math.min(3, parseFloat(props.speed ?? "1") || 1))} className={className} bg={bg} />;
  if (props.kind === "plush") return <PlushPet id={props.plush ?? "puff"} anim={props.anim ?? "bounce"} speed={Math.max(0.25, Math.min(3, parseFloat(props.speed ?? "1") || 1))} className={className} bg={bg} />;
  const fb = <PlushPet id="puff" anim={props.anim ?? "bounce"} speed={1} className={className} bg={bg} />;
  if (typeof document !== "undefined" && !hasWebGL()) return fb;
  const reactAnim = act === "click" ? REACT_CLICK : act === "hover" ? REACT_HOVER : null;
  const auto = (props.rotate ?? "auto") === "auto";
  return (
    <div className={className} style={{ touchAction: "none", cursor: interactive ? "grab" : "default", width: "100%", height: "100%", background: bg }} draggable={false}
      onPointerDown={(e) => { if (interactive) e.stopPropagation(); }} onPointerEnter={() => setAct((a) => (a === "click" ? a : "hover"))} onPointerLeave={() => setAct((a) => (a === "click" ? a : ""))} onClick={() => { setAct("click"); setTimeout(() => setAct(""), 1000); }} onDragStart={(e) => e.preventDefault()}>
      <GlGuard fallback={fb}>
      <Canvas dpr={[1, 2]} camera={{ position: [0, 1.7, 6.6], fov: 32 }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} frameloop="always">
        <ambientLight intensity={0.9} />
        <directionalLight position={[3, 5, 4]} intensity={2.2} />
        <directionalLight position={[-4, 2, -3]} intensity={0.8} color="#9bb4ff" />
        <hemisphereLight args={["#ffffff", "#4a4f66", 0.6]} />
        <Character p={reactAnim ? { ...props, anim: reactAnim } : props} />
        <ContactShadows position={[0, -0.02, 0]} opacity={0.5} scale={5} blur={2.6} far={2.2} />
        <OrbitControls target={[0, 1.25, 0]} enableZoom={false} enablePan={false} enabled={interactive} autoRotate={auto} autoRotateSpeed={1.6} minPolarAngle={Math.PI * 0.2} maxPolarAngle={Math.PI * 0.62} makeDefault />
      </Canvas>
      </GlGuard>
    </div>
  );
}
export { KINDS };
