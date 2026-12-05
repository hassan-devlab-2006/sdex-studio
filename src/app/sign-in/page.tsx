"use client";

import { useState } from "react";
import { Logo } from "@/components/editor/Logo";

const PROVIDERS = [
  { id: "google", label: "Continue with Google", glyph: "G" },
  { id: "apple", label: "Continue with Apple", glyph: "" },
  { id: "github", label: "Continue with GitHub", glyph: "GH" },
  { id: "gmail", label: "Continue with Gmail", glyph: "M" },
];

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  function go(provider: string, who: string) {
    setBusy(provider);
    window.setTimeout(() => {
      try { window.localStorage.setItem("forge.simulated.account", JSON.stringify({ provider, who, simulated: true, at: Date.now() })); } catch { /* ignore */ }
      window.location.href = "/";
    }, 900);
  }
  function existing(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^@\s]{1,64}@[^@\s]{1,120}\.[^@\s]{2,}$/.test(email)) { setErr("Enter a valid email address."); return; }
    setErr("");
    go("existing", email);
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0a0a0b] px-4 py-10 text-[#f2f2f4]">
      <div className="w-full max-w-[400px] rounded-[14px] border border-[#2b2b30] bg-[#101012] p-6">
        <div className="mb-5 flex justify-center"><Logo size={30} /></div>
        <h1 className="text-center text-[20px] font-semibold">Sign in to SDEX Studio</h1>
        <p className="mt-1 text-center text-[12px] text-[#8e8e9a]">Pick a way to continue.</p>
        <div className="mt-3 rounded-[8px] border border-[#5a4a1e] bg-[#1a160a] px-3 py-2 text-[11px] leading-relaxed text-[#e6c36a]" data-testid="sim-note">
          Simulated sign-in. No real Google, Apple or GitHub account is contacted and no password is collected. Nothing leaves your browser.
        </div>
        <div className="mt-4 space-y-2">
          {PROVIDERS.map((p) => (
            <button type="button" key={p.id} disabled={!!busy} onClick={() => go(p.id, p.id)} className="flex h-[42px] w-full items-center gap-3 rounded-[8px] border border-[#3a3a44] bg-[#16161a] px-3 text-[13px] font-medium hover:bg-[#1e1e23] disabled:opacity-60">
              <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#26262c] text-[10px] font-bold">{p.glyph || "A"}</span>
              <span className="flex-1 text-left">{busy === p.id ? "Signing in (simulated)…" : p.label}</span>
              <span className="text-[9px] uppercase tracking-wider text-[#6c6c78]">simulated</span>
            </button>
          ))}
        </div>
        <div className="my-4 flex items-center gap-2 text-[10px] text-[#6c6c78]"><span className="h-px flex-1 bg-[#2b2b30]" />existing account<span className="h-px flex-1 bg-[#2b2b30]" /></div>
        <form onSubmit={existing} className="space-y-2">
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="off" placeholder="you@example.com" maxLength={190} className="h-[42px] w-full rounded-[8px] border border-[#3a3a44] bg-[#0a0a0b] px-3 text-[13px] outline-none focus:border-[#8a8a95]" />
          {err && <p className="text-[11px] text-[#e58a8a]">{err}</p>}
          <button type="button" disabled={!!busy} className="h-[42px] w-full rounded-[8px] bg-[#f2f2f4] text-[13px] font-semibold text-[#0a0a0b] disabled:opacity-60">{busy === "existing" ? "Signing in (simulated)…" : "Sign in with email"}</button>
        </form>
        <a href="/" className="mt-4 block text-center text-[11px] text-[#8e8e9a] underline">Continue without signing in</a>
      </div>
    </main>
  );
}
