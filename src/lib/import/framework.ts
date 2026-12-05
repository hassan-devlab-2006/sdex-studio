import { frameworks } from "@vercel/frameworks";

/**
 * Naming a project's framework from the project's own files and dependencies.
 *
 * The table is the one Vercel's CLI builds on, so a project we import is recognised the way the
 * platform will recognise it. Each entry groups detectors into "every" (all must match) and "some"
 * (any one matches); a detector names a root file, a package in package.json, or a pattern inside
 * package.json. A detector kind we do not understand counts as no match, never as a hit.
 */

export type PackageFacts = { deps: Set<string>; text: string };

type FrameworkDetector = { path?: string; matchPackage?: string; matchContent?: string; fallback?: boolean };
type FrameworkEntry = {
  name?: string;
  slug?: string;
  detectors?: { every?: FrameworkDetector[]; some?: FrameworkDetector[] };
  settings?: { devCommand?: { value?: string; placeholder?: string } };
};

export function detectFramework(files: readonly string[], pkg: PackageFacts = { deps: new Set(), text: "" }): { name: string | null; devCommand: string | null } {
  const root = new Set(files.filter((f) => !f.includes("/")));
  const stem = (file: string) => file.replace(/\.(js|ts|mjs|cjs|jsx|tsx)$/, "");
  const rootStems = new Set([...root].map(stem));
  const hit = (detector: FrameworkDetector) => {
    if (detector.fallback) return false;
    if (detector.matchContent) {
      if (!pkg.text) return false;
      try {
        return new RegExp(detector.matchContent).test(pkg.text);
      } catch {
        return false;
      }
    }
    if (detector.matchPackage) return pkg.deps.has(detector.matchPackage);
    if (!detector.path) return false;
    const wanted = detector.path.replace(/^\//, "");
    return root.has(wanted) || rootStems.has(stem(wanted));
  };
  const list = (frameworks as unknown as FrameworkEntry[]) ?? [];
  for (const entry of list) {
    const every = entry.detectors?.every ?? [];
    const some = entry.detectors?.some ?? [];
    const matched = every.length > 0 ? every.every(hit) : some.length > 0 ? some.some(hit) : false;
    if (matched) return { name: entry.name ?? entry.slug ?? null, devCommand: entry.settings?.devCommand?.value ?? null };
  }
  return { name: null, devCommand: null };
}
