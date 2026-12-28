import type { Cut } from "./cloth";
import type { Cut2 } from "./hair";

export type Outfit = "day" | "night" | "bath" | "out" | "doctor";
export interface Taste { main: string; second: string; pattern: 0 | 1 | 2 | 3 | 4; hair: number }

const pale = (c: string, k: number) => {
  const n = parseInt(c.slice(1), 16);
  return "#" + [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * (1 - k) + 246 * k).toString(16).padStart(2, "0")).join("");
};
const socks = (color: string, stripe: string): Cut => ({ neck: 0, arm: -1, leg: 9, from: 1.72, loose: 0.0022, color, color2: stripe, pattern: 1, rib: stripe });
const shoes = (color: string): Cut => ({ neck: 0, arm: -1, leg: 9, from: 1.93, loose: 0.006, color, rib: "#f1efe9", soft: 1 });
const jeans: Partial<Cut> = { color: "#3f5470", color2: "#8fa3bd", pattern: 4 };

/** What the child has on. Always covered: in the bath there is a wrap or a swimsuit under the foam. */
export function wear(age: number, what: Outfit, t: Taste): Cut[] {
  const { main, second, pattern } = t;
  if (what === "bath") return age < 2 ? [{ neck: 0.98, arm: 0.35, leg: 0.4, loose: 0.007, color: "#f4f3ef", rib: "#e4e8e8" }] : [{ neck: 1.0, arm: 0.5, leg: 0.55, loose: 0.004, color: main, color2: second, pattern: 1, rib: second }];
  if (age < 1.2) {
    if (what === "night") return [{ neck: 1.03, arm: 2, leg: 3.2, loose: 0.005, color: pale(second, 0.72), color2: pale(main, 0.35), pattern: 2, snaps: true, rib: pale(main, 0.45) }];
    if (what === "out") return [{ neck: 1.06, arm: 2, leg: 3.2, loose: 0.011, color: main, color2: second, pattern: 0, snaps: true, rib: pale(main, 0.4), over: 1 }];
    return [{ neck: 1.03, arm: 2, leg: 3.2, loose: 0.004, color: pale(main, 0.8), color2: main, pattern, snaps: true, rib: pale(main, 0.5) }];
  }
  const big = Math.min(1, Math.max(0, (age - 2) / 10));
  if (what === "night") return [{ neck: 1.02, low: 0.04, arm: 1.9, leg: 0.16, loose: 0.013 + 0.012 * big, color: pale(main, 0.55), color2: main, pattern: age < 10 ? 3 : 1, rib: main, over: 1 }, { neck: 0.4, arm: 0, leg: 1.8, loose: 0.014 + 0.012 * big, color: pale(main, 0.55), color2: main, pattern: age < 10 ? 3 : 1, rib: main }];
  if (age >= 11) return older(age, what, t);
  const under: Cut = { neck: 0.4, arm: 0, leg: 1.86, loose: 0.012 + 0.012 * big, color: "#3f5470", ...jeans, rib: "#3f5470" };
  const feet = what === "out" ? shoes(second) : socks(pale(second, 0.6), pale(second, 0.25));
  return [under, { neck: 1.02, low: 0.03, arm: what === "out" ? 1.92 : 0.62, leg: 0.16, loose: 0.012 + 0.008 * big, color: main, color2: pale(main, 0.65), pattern: what === "out" ? 0 : pattern === 3 ? 1 : pattern, rib: second, over: 1 }, feet];
}

/** What a teenager picks: a hoodie, a sweater or a loose T-shirt, with jeans that change from year to year. */
function older(age: number, what: Outfit, t: Taste): Cut[] {
  const { main } = t, year = Math.floor(age) + t.hair + t.pattern;
  const [c1, c2] = ([["#3d4f68", "#8299b5"], ["#23282f", "#4b535e"], ["#5b7391", "#a9bcd0"]] as const)[year % 3]!;
  const legs: Cut = { neck: 0.4, arm: 0, leg: 1.97, loose: 0.01, folds: 0.0045, color: c1, color2: c2, rib: c1, pattern: 4 };
  const feet = what === "out" ? { ...shoes("#e9e7e1"), sneaker: true } : socks("#d9d8d3", pale(main, 0.3));
  const kind = what === "doctor" ? 2 : what === "out" ? 0 : year % 3;
  const top: Cut = kind === 2
    ? { neck: 1.05, low: -0.05, arm: 0.86, leg: 0.3, loose: 0.02, folds: 0.0055, color: pale(main, 0.62), rib: pale(main, 0.55), over: 1 }
    : { neck: 1.05, low: 0.0, arm: 1.93, leg: 0.2, loose: 0.023, folds: 0.007, band: true, hood: kind === 0, color: main, rib: main, over: 1 };
  return [legs, top, feet];
}

/** Hair by age: down at birth, wisps, then a cut that they come to choose. */
export function hairOf(age: number, choice: number): Cut2 {
  if (age < 0.35) return { style: "fuzz", length: 0.014 };
  if (age < 1.4) return { style: "wisps", length: 0.02 + 0.014 * age };
  const s = (["short", "bob", "tied", "curls"] as const)[choice % 4]!;
  if (age < 3 && s !== "curls") return { style: "short", length: 0.055 };
  return { style: s, length: s === "short" ? 0.06 : s === "curls" ? 0.09 : 0.1 };
}
