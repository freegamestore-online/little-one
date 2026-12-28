import { LAST, NEEDS, STEPS, extraOf, lasts, type Need } from "./ages";
import type { Outfit, Taste } from "../world/wear";

export type Who = "girl" | "boy" | "child";
export type Habit = "sleep" | "food" | "active" | "tidy" | "screens" | "learn" | "kind" | "brave";
export type IllKind = "cold" | "fever" | "tummy" | "ear" | "teeth" | "rash" | "headache";
export interface Ill { kind: IllKind; left: number; seen: boolean; care: number }
export interface Photo { step: number; text: string; pic?: string }

/** One child: everything that is saved. */
export interface Kid {
  v: 1;
  name: string;
  who: Who;
  skin: number; eyes: number; hairColor: number;
  seed: number;
  taste: Taste;
  /** What they were born with, 0..1. Care works with it and never against it. */
  nature: { lively: number; easy: number; bold: number; warm: number };
  /** What the days have made of them, 0..100. */
  habits: Record<Habit, number>;
  trust: number;
  step: number;
  days: number;
  hour: number;
  needs: Record<Need, number>;
  dirt: number;
  asleep: "no" | "nap" | "night";
  wakes: number; // night wakings still to come
  outfit: Outfit;
  ill: Ill | null;
  shots: string[]; // check-ups done
  due: string | null; // a check-up that is due
  done: string[]; // milestones seen
  talked: string[]; // conversations had
  event: string | null; // something waiting to be talked about
  eventAt: number; // the hour it comes up
  low: number; // seconds spent badly in need
  helped: number; // how often a relative stepped in
  photos: Photo[];
  notes: string[]; // lines for the letter at the end
  spots: number;
  seen: number; // clock time of the last visit
  finished: boolean;
}

export const DAWN = 7;
export const DUSK = 19.5;
/** Hours that pass each second while awake: a day lasts about six minutes. */
export const PACE = (DUSK - DAWN) / 360;

export const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const ageOf = (k: Kid) => STEPS[Math.min(LAST, k.step)]!;

export function rng(seed: number) {
  let s = (seed % 2147483646) + 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function born(o: { name: string; who: Who; skin: number; eyes: number; hairColor: number; hair?: number; main?: string; second?: string; step?: number; seed?: number }): Kid {
  const seed = o.seed ?? Math.floor(Math.random() * 1e9);
  const r = rng(seed);
  const n = () => 0.15 + 0.7 * r();
  const step = o.step ?? 0;
  const mid = step ? 58 : 50;
  return {
    v: 1, name: o.name.trim().slice(0, 14) || "Sunny", who: o.who, skin: o.skin, eyes: o.eyes, hairColor: o.hairColor, seed,
    taste: { main: o.main ?? "#6f97ad", second: o.second ?? "#d9a35b", pattern: 3, hair: o.hair ?? (o.who === "boy" ? 0 : o.who === "girl" ? 1 : 3) },
    nature: { lively: n(), easy: n(), bold: n(), warm: n() },
    habits: { sleep: mid, food: mid, active: mid, tidy: mid, screens: mid, learn: mid, kind: mid, brave: mid },
    trust: step ? 60 : 50,
    step, days: 0, hour: 8,
    needs: { food: step ? 62 : 42, rest: 82, clean: 88, play: 62, love: 66, extra: 72 },
    dirt: 0.05, asleep: "no", wakes: 0, outfit: "day", ill: null,
    shots: CHECKS.filter((c) => c.at < STEPS[step]! - 0.01).map((c) => c.id), due: null,
    done: [], talked: [], event: null, eventAt: 0, low: 0, helped: 0, photos: [], notes: [], spots: 0, seen: 0, finished: false,
  };
}

/** Check-ups with vaccines, as the Australian schedule has them up to 4; then the school years. */
export const CHECKS: { id: string; at: number; name: string }[] = [
  { id: "c2m", at: 0.17, name: "2 month check-up" },
  { id: "c4m", at: 0.34, name: "4 month check-up" },
  { id: "c6m", at: 0.5, name: "6 month check-up" },
  { id: "c12m", at: 1, name: "12 month check-up" },
  { id: "c18m", at: 1.5, name: "18 month check-up" },
  { id: "c4y", at: 4, name: "4 year check-up" },
  { id: "c8y", at: 8, name: "Eyes and teeth check-up" },
  { id: "c12y", at: 12.5, name: "High school check-up" },
  { id: "c16y", at: 16, name: "Teen check-up" },
];

const HARM: Record<IllKind, { age: [number, number]; name: string; lasts: number }> = {
  teeth: { age: [0.42, 1.6], name: "Teething", lasts: 260 },
  cold: { age: [0.2, 18], name: "A cold", lasts: 420 },
  fever: { age: [0, 18], name: "A fever", lasts: 380 },
  ear: { age: [0.5, 8], name: "Sore ear", lasts: 340 },
  tummy: { age: [0.9, 18], name: "Tummy bug", lasts: 320 },
  rash: { age: [1, 9], name: "An itchy rash", lasts: 360 },
  headache: { age: [10, 18], name: "A headache", lasts: 200 },
};
export const illName = (i: IllKind) => HARM[i].name;
export const fits = (i: IllKind, age: number) => age >= HARM[i].age[0] && age <= HARM[i].age[1];
export const fallIll = (k: Kid, kind: IllKind) => { k.ill = { kind, left: HARM[kind].lasts, seen: false, care: 0 }; };

export type Happening = "woke" | "nightWoke" | "morning" | "ill" | "better" | "helper" | "event" | "due" | "tucked";

/** Moves life on by some seconds. Changes the child given and says what happened. */
export function live(k: Kid, secs: number, rnd: () => number = Math.random): Happening[] {
  const out: Happening[] = [];
  const age = ageOf(k);
  const N = k.needs;
  if (k.asleep !== "no") {
    const night = k.asleep === "night";
    const h = secs * (night ? 0.52 : 0.12);
    k.hour += h;
    const good = 0.8 + k.habits.sleep / 250;
    N.rest = clamp(N.rest + h * (night ? 11 : 46) * good);
    N.food = clamp(N.food - h * (age < 1 ? 6.5 : 3.2), night && age > 0.9 ? 30 : 6);
    if (age < 2) N.extra = clamp(N.extra - h * 5, 14);
    N.love = clamp(N.love - h * 1.2, 30);
    N.play = clamp(N.play - h * 1, 30);
    if (k.ill) ailing(k, secs * 2.2, out);
    if (night && k.wakes > 0 && k.hour >= 24 + (k.wakes === 2 ? 0.8 : 4)) {
      k.wakes--;
      k.asleep = "no";
      N.food = Math.min(N.food, 26);
      N.rest = Math.max(N.rest, 45);
      out.push("nightWoke");
    } else if (night && k.hour >= 24 + DAWN) {
      k.asleep = "no";
      k.hour = DAWN;
      out.push("morning");
    } else if (!night && (N.rest >= 99 || (N.food < 12 && N.rest > 45))) {
      k.asleep = "no";
      out.push("woke");
    }
    return out;
  }
  const inNight = k.hour >= 23;
  if (!inNight) k.hour = Math.min(22.5, k.hour + secs * PACE);
  else k.hour += secs * PACE * 0.3;
  const care = k.ill ? 1.25 : 1;
  for (const n of NEEDS) {
    let d = (100 / lasts(n, age)) * secs * care;
    if (n === "extra" && extraOf(age) === "learn" && (k.hour < 8 || k.hour > 18)) d = 0;
    if (n === "rest" && k.hour > DUSK) d *= 1.8;
    if (n === "play") d *= 0.75 + 0.5 * k.nature.lively;
    if (n === "love") d *= 0.75 + 0.5 * k.nature.warm;
    if (inNight && n !== "rest") d *= 0.4;
    N[n] = clamp(N[n] - d);
  }
  k.dirt = clamp(1 - N.clean / 100, 0, 1) * 0.9;

  // going without for long is felt, and then somebody steps in
  const bad = NEEDS.filter((n) => N[n] < 6).length;
  k.low = clamp(k.low + (bad ? secs * bad : -secs * 2), 0, 1e6);
  if (k.low > 25) { k.trust = clamp(k.trust - secs * 0.03 * bad); }
  if (k.low > 210) {
    k.low = 0;
    k.helped++;
    k.trust = clamp(k.trust - 5);
    for (const n of NEEDS) N[n] = Math.max(N[n], 60);
    out.push("helper");
  }
  if (k.ill) ailing(k, secs, out);
  if (k.hour >= 24 + DAWN) { k.hour = DAWN; out.push("morning"); return out; }
  // nobody stays up for ever: when bedtime is missed, somebody else sees to it
  if ((k.hour >= 22.5 && N.rest < 24) || out.includes("helper") && k.hour > 21) {
    if (!inNight) k.wakes = wakings(k);
    k.asleep = "night";
    k.habits.sleep = clamp(k.habits.sleep - 3);
    out.push("tucked");
    return out;
  }
  if (k.event && k.eventAt > 0 && k.hour >= k.eventAt && !inNight) { k.eventAt = 0; out.push("event"); }
  void rnd;
  return out;
}

function ailing(k: Kid, secs: number, out: Happening[]) {
  const i = k.ill!;
  // care makes it shorter; serious things wait for the doctor
  const waits = needsDoctor(k) && !i.seen;
  i.left -= secs * (waits ? 0.15 : 1 + i.care * 0.5);
  if (i.left <= 0) { k.ill = null; out.push("better"); }
}

/** Whether this is one for the doctor. Any fever under three months always is. */
export function needsDoctor(k: Kid): boolean {
  if (!k.ill) return false;
  const a = ageOf(k), i = k.ill.kind;
  return i === "ear" || i === "rash" || (i === "fever" && (a < 0.26 || k.ill.left < 150));
}

/** What morning brings: a little older, and now and then something new. */
export function morning(k: Kid, rnd: () => number, events: { id: string; from: number; to: number }[]): void {
  k.days++;
  if (k.step < LAST) k.step++;
  const age = ageOf(k);
  const N = k.needs;
  N.food = Math.min(N.food, 45);
  N.rest = Math.max(N.rest, 90);
  if (extraOf(age) === "learn") N.extra = 45;
  N.play = Math.min(N.play, 62); N.love = Math.min(N.love, 72);
  const h = k.habits;
  // habits drift back to the middle unless they are kept up
  for (const n in h) h[n as Habit] += (50 - h[n as Habit]) * 0.012;
  k.spots = age > 12.4 && age < 17 ? clamp(0.25 + 0.5 * rnd() - (N.clean > 60 ? 0.2 : 0), 0, 0.7) : 0;
  const c = CHECKS.find((c) => c.at <= age + 0.01 && !k.shots.includes(c.id));
  k.due = c && c.at > age - 1 ? c.id : null;
  const chance = 0.13 + 0.12 * (1 - Math.min(N.clean, N.food) / 100) + (h.food < 40 ? 0.05 : 0) + (h.sleep < 40 ? 0.05 : 0);
  if (!k.ill && k.days > 1 && rnd() < chance) {
    const can = (Object.keys(HARM) as IllKind[]).filter((i) => fits(i, age) && (i !== "fever" || age > 0.3 || rnd() < 0.3));
    if (can.length) fallIll(k, can[Math.floor(rnd() * can.length)]!);
  }
  const fresh = events.filter((e) => age >= e.from && age <= e.to && !k.talked.includes(e.id));
  if (fresh.length) {
    // what will soon be outgrown comes first
    fresh.sort((a, b) => a.to - b.to);
    k.event = fresh[Math.floor(rnd() * Math.min(2, fresh.length))]!.id;
    k.eventAt = 9 + rnd() * 4;
  } else { k.event = null; k.eventAt = 0; }
}

/** How many times a baby wakes in the night. */
export function wakings(k: Kid): number {
  const a = ageOf(k);
  if (a < 0.2) return 2;
  if (a < 0.45) return 1;
  if (a < 1) return k.habits.sleep < 55 || k.ill ? 1 : 0;
  return 0;
}

/** Time away is never punished: a grandparent has been there. */
export function whileAway(k: Kid, secs: number): boolean {
  if (secs < 900) return false;
  for (const n of NEEDS) k.needs[n] = clamp(k.needs[n], 48, 82);
  k.low = 0;
  if (k.asleep === "nap") k.asleep = "no";
  return true;
}

export const worst = (k: Kid) => NEEDS.reduce((a, b) => (k.needs[b] < k.needs[a] ? b : a));

export type Cry = Need | "ill" | "wind" | null;
/** What is wrong just now, the most pressing first. */
export function plea(k: Kid): Cry {
  if (k.asleep !== "no") return null;
  const w = worst(k), age = ageOf(k);
  const line = age < 1.1 ? 30 : 24;
  if (k.ill && k.ill.care < 1 && k.needs[w] > 14) return "ill";
  return k.needs[w] < line ? w : null;
}

export function gain(k: Kid, g: Partial<Record<Need, number>>, h: Partial<Record<Habit, number>> = {}, trust = 0) {
  for (const n in g) k.needs[n as Need] = clamp(k.needs[n as Need] + g[n as Need]!);
  for (const n in h) k.habits[n as Habit] = clamp(k.habits[n as Habit] + h[n as Habit]!);
  k.trust = clamp(k.trust + trust);
}

/** Who they have become, in a few words that come from the days you had. */
export function character(k: Kid): string[] {
  const h = k.habits, n = k.nature;
  const all: [number, string][] = [
    [h.kind + n.warm * 12, "kind"], [h.brave + n.bold * 12, "brave"], [h.learn + 5, "curious"], [h.active + n.lively * 12, "full of energy"],
    [h.tidy, "good at looking after things"], [h.food, "a happy eater"], [h.sleep + n.easy * 8, "calm"], [h.screens, "good at switching off"], [k.trust, "open with you"],
  ];
  return all.sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x[1]);
}
