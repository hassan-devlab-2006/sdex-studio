/** Where an agent last wrote, so the editor can show a Live Agent badge on that element. In memory only. */
type Act = { nodeId: string; action: string; at: number };
const g = globalThis as unknown as { __forgeAct?: Map<string, Act> };
const map = () => (g.__forgeAct ??= new Map());
export function markActivity(projectId: string, nodeId: string, action: string) {
  map().set(projectId, { nodeId, action, at: Date.now() });
}
export function readActivity(projectId: string, windowMs = 4000) {
  const a = map().get(projectId);
  if (!a) return { active: false as const };
  const age = Date.now() - a.at;
  return age <= windowMs ? { active: true as const, nodeId: a.nodeId, action: a.action, ageMs: age } : { active: false as const };
}
