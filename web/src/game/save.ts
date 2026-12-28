import type { Kid } from "./sim";

const KEY = "little-one:v1";
export interface Saved { kid: Kid; at: number }

/** Everything stays on this device. */
export function load(): Saved | null {
  try {
    const t = localStorage.getItem(KEY);
    if (!t) return null;
    const s = JSON.parse(t) as Saved;
    return s?.kid?.v === 1 && Number.isFinite(s.kid.step) && s.kid.needs ? s : null;
  } catch { return null; }
}
export function save(kid: Kid): boolean {
  const put = (k: Kid) => localStorage.setItem(KEY, JSON.stringify({ kid: k, at: Date.now() }));
  try { put(kid); return true; } catch {
    // when the device is full, the oldest pictures go first and the words stay
    try { put({ ...kid, photos: kid.photos.map((p, i) => (i < kid.photos.length - 6 ? { ...p, pic: undefined } : p)) }); return true; } catch { return false; }
  }
}
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } }
