const SESSION_KEY = "forge.session";
const LEGACY_KEY = "forge.projects.v1";

export function getSessionId(): string {
  let id = window.localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = (crypto.randomUUID?.() ?? `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`).replace(/-/g, "");
    window.localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function projectsKey(): string {
  const key = `forge.${getSessionId()}.projects.v1`;
  const legacy = window.localStorage.getItem(LEGACY_KEY);
  if (legacy && !window.localStorage.getItem(key)) {
    window.localStorage.setItem(key, legacy);
  }
  if (legacy) window.localStorage.removeItem(LEGACY_KEY);
  return key;
}
