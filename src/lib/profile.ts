/**
 * The person using this copy of the app.
 *
 * There is no account server: the app runs on the user's own machine and its work is theirs. What the
 * entry screen asks for is the name this copy greets them with, kept here and nowhere else.
 */

export type Profile = { name: string; createdAt: string };

const KEY = "forge-profile";

export function readProfile(): Profile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Profile>;
    const name = typeof parsed.name === "string" ? parsed.name.trim() : "";
    if (!name) return null;
    return { name: name.slice(0, 40), createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : new Date().toISOString() };
  } catch {
    return null;
  }
}

export function saveProfile(name: string): Profile {
  const profile: Profile = { name: name.trim().slice(0, 40), createdAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // storage full or blocked: the session still works, it just will not remember the name
  }
  return profile;
}

export function clearProfile(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
