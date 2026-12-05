"use client";
import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    const chunk = /ChunkLoadError|Loading chunk|dynamically imported module|Failed to fetch/i.test(String(error?.message) + String(error?.name));
    const key = "sdex.retry";
    const n = Number(sessionStorage.getItem(key) ?? "0");
    if (chunk && n < 2) { sessionStorage.setItem(key, String(n + 1)); const t = setTimeout(() => window.location.reload(), 800); return () => clearTimeout(t); }
    const t = setTimeout(() => { sessionStorage.removeItem(key); }, 20000);
    return () => clearTimeout(t);
  }, [error]);
  return (
    <html lang="en"><body><main style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, background: "var(--bg-canvas)", color: "var(--text-primary)", fontFamily: "system-ui, sans-serif", padding: 24, textAlign: "center" }}>
      <h1 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>Something hiccuped</h1>
      <p style={{ color: "var(--text-secondary)", fontSize: 14, margin: 0, maxWidth: 360 }}>Your work is saved in this browser. Try again, it usually clears right away.</p>
      <div style={{ display: "flex", gap: 10 }}>
        <button type="button" onClick={() => reset()} style={{ background: "var(--text-primary)", color: "#0a0a0c", border: 0, borderRadius: 8, padding: "10px 18px", fontWeight: 600 }}>Try again</button>
        <button type="button" onClick={() => window.location.reload()} style={{ background: "transparent", color: "var(--text-primary)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 18px" }}>Reload</button>
      </div>
    </main></body></html>
  );
}

