import { STEPS } from "./ages";
import { actFor, doctor, gamesFor, MILESTONES, type Act } from "./acts";
import { guideLines, ruleLines } from "./guides";
import { clipOf, spoken } from "./lines";
import { ageOf, born, CHECKS, fallIll, fits, rng, type IllKind } from "./sim";
import { TALKS } from "./talks";

const NAME = "Zyx";
const ILLS: IllKind[] = ["cold", "fever", "tummy", "ear", "teeth", "rash", "headache"];

/** Every line that is read aloud. The store's build records them, see scripts/make-voices.mjs. */
export function allLines(): string[] {
  const out = new Set<string>();
  const add = (t: string) => { if (t) out.add(spoken(t, NAME)); };
  for (const l of [...guideLines(), ...ruleLines()]) add(l);
  add("Awake and hungry. That's normal: small tummies need milk at night too.");
  add("Awake again. Keep it dark, quiet and short.");
  add("That was too much to wait for. Your sister has stepped in and helped. It's fine to ask for help, but don't leave it so long.");
  for (const m of MILESTONES) add(`${m.text}. ${m.note}`);
  for (const t of TALKS) { add(t.say); for (const o of t.opts) add(o.r); add(t.tip); }
  const act = (a: Act | null) => {
    for (const s of a?.steps ?? []) {
      add(s.say);
      if (s.k === "pick") for (const o of s.opts) add(o.r);
      if (s.k === "dial") {
        add(s.low); add(s.high);
        for (let v = s.min; v <= s.max; v += s.step) if (v >= s.lo && v <= s.hi) add(`${v} °C. Just right: 37 to 38 is safe.`);
      }
    }
  };
  const r = rng(7);
  STEPS.forEach((_, step) => {
    const k = born({ name: NAME, who: "child", skin: 0, eyes: 0, hairColor: 0, step, seed: 3 });
    for (const hour of [8, 13, 18, 21, 2]) for (let turn = 0; turn < 6; turn++) {
      k.hour = hour; k.ill = null;
      for (const n of ["food", "rest", "clean", "extra", "play", "love"] as const) act(actFor(n, k, r));
      act(doctor(k, r));
    }
    for (const kind of ILLS) if (fits(kind, ageOf(k))) { fallIll(k, kind); k.ill!.care = 0; for (const n of ["food", "rest", "clean", "extra", "love"] as const) act(actFor(n, k, r)); act(doctor(k, r)); }
    k.ill = null;
    for (const c of CHECKS) { k.due = c.id; for (let i = 0; i < 4; i++) act(doctor(k, r)); }
    k.due = null;
    for (const g of gamesFor(ageOf(k))) act(g.make(k));
  });
  return [...out];
}
export const clips = () => allLines().map((text) => ({ id: clipOf(text), text }));
