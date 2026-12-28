import { LAST, STEPS } from "../game/ages";
import { actFor, doctor, GAMES, gamesFor, MILESTONES, sum, type Act } from "../game/acts";
import { letter } from "../game/game";
import { GUIDES, RULES, TOPICS } from "../game/guides";
import { clipOf, spoken } from "../game/lines";
import { forget, load, save } from "../game/save";
import { ageOf, character, CHECKS, fallIll, fits, rng, whileAway, type IllKind } from "../game/sim";
import { TALKS } from "../game/talks";
import { careful, doStep, game, grow, kid } from "../test/standin";

test("a child who is cared for grows up, step by step, and there is a letter at the end", () => {
  const g = game();
  g.begin(true);
  const r = grow(g, careful);
  expect(r.seen && g.view.k).toBe("end");
  expect(g.kid.step).toBe(LAST);
  for (const v of ["milk", "cot", "bath", "meal", "teenbed"]) expect([...r.views].join()).toContain(v);
  expect(g.kid.photos.length).toBe(MILESTONES.length);
  expect(g.kid.trust).toBeGreaterThan(60);
  expect(g.kid.shots.length).toBeGreaterThanOrEqual(CHECKS.length - 1);
  expect(letter(g.kid).join(" ")).not.toMatch(/undefined|\{n\}|NaN/);
  g.onward();
  expect(g.view.k).toBe("care");
}, 60000);

test("a child who is left alone is helped by family, loses trust and still grows up safe", () => {
  const g = game(kid({ seed: 9 }));
  g.begin(true);
  const heard = new Set<string>();
  g.subscribe(() => heard.add(g.line));
  grow(g, () => {});
  expect(g.view.k).toBe("end");
  expect([...heard].some((l) => l.includes("sister has stepped in"))).toBe(true);
  expect([...heard].join(" ")).not.toMatch(/\bdie[sd]?\b|\bdead\b/i);
  const good = game(); good.begin(true); grow(good, careful);
  expect(g.kid.trust).toBeLessThan(good.kid.trust);
  expect(letter(g.kid)).not.toEqual(letter(good.kid));
}, 60000);

test("every activity at every age can be finished", () => {
  const r = rng(5), acts = new Set<string>();
  const run = (make: (g: ReturnType<typeof game>) => Act | null, step: number, ill?: IllKind) => {
    const k = kid({ step }); if (ill) fallIll(k, ill);
    const g = game(k); g.begin(false);
    k.done = MILESTONES.map((m) => m.id); while (g.view.k === "story") g.onward();
    k.asleep = "no";
    const a = make(g); if (!a) return;
    expect(a.steps.length, a.id).toBeGreaterThan(0);
    for (const s of a.steps) if (s.k === "pick") { expect(s.opts.some((o) => o.ok), `${a.id}: ${s.say}`).toBe(true); expect(new Set(s.opts.map((o) => o.t)).size, a.id).toBe(s.opts.length); }
    g.start(a);
    for (let i = 0; i < 900 && g.view.k === "act"; i++) { doStep(g); g.tick(0.25); }
    expect(g.view.k, `${a.id} at ${STEPS[step]}`).not.toBe("act");
    acts.add(a.id);
  };
  for (let step = 0; step <= LAST; step++) {
    for (const n of ["food", "rest", "extra", "clean", "love"] as const) for (let i = 0; i < 4; i++) run((g) => actFor(n, g.kid, r), step);
    for (const p of gamesFor(STEPS[step]!)) run((g) => p.make(g.kid), step);
    for (const ill of ["cold", "fever", "tummy", "ear", "teeth", "rash", "headache"] as const) if (fits(ill, STEPS[step]!)) run((g) => doctor(g.kid, r), step, ill);
    run((g) => doctor(g.kid, r), step);
  }
  expect(acts.size).toBeGreaterThan(12);
}, 60000);

test("helping hands finish a step without fingers", () => {
  const g = game(); g.begin(true); while (g.view.k === "story") g.onward();
  g.start(actFor("clean", g.kid, rng(1))!);
  for (let i = 0; i < 2000 && g.view.k === "act"; i++) {
    const v = g.view, s = v.act.steps[v.i];
    if (s && ["pick", "dial"].includes(s.k) || v.reply || v.ended) doStep(g); else g.help();
    g.tick(0.25);
  }
  expect(g.view.k).toBe("care");
});

test("there is something to play at every age, and always a talk later on", () => {
  for (const a of STEPS) expect(gamesFor(a).length, String(a)).toBeGreaterThanOrEqual(2);
  expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
  for (const a of STEPS) if (a >= 4) expect(TALKS.filter((t) => a >= t.from && a <= t.to).length, String(a)).toBeGreaterThan(0);
  expect(new Set(TALKS.map((t) => t.id)).size).toBe(TALKS.length);
  for (const t of TALKS) { expect(t.opts).toHaveLength(3); expect(Math.max(...t.opts.map((o) => o.trust)), t.id).toBeGreaterThan(0); }
});

test("sums have one right answer", () => {
  const r = rng(2);
  for (let i = 0; i < 400; i++) { const s = sum(4 + (i % 14), r); expect(s.no).not.toContain(s.a); expect(new Set(s.no).size).toBe(s.no.length); }
});

test("care facts that matter most", () => {
  const all = JSON.stringify(GUIDES), nb = GUIDES.newborn;
  expect(nb.sleep.join(" ")).toMatch(/back/i);
  expect(all).not.toMatch(/(on|onto) (the|their) (tummy|stomach) to sleep/i);
  for (const c of Object.values(GUIDES)) for (const t of TOPICS) expect(c[t.id].length).toBeGreaterThan(1);
  const bath = actFor("clean", kid(), rng(1))!.steps.find((s) => s.k === "dial");
  expect(bath?.k === "dial" && [bath.lo, bath.hi]).toEqual([37, 38]);
});

test("nothing adult is anywhere in the words", () => {
  const words = JSON.stringify([GUIDES, RULES, TALKS, MILESTONES]);
  expect(words).not.toMatch(/\b(sex\w*|kiss\w*|dating|boyfriend|girlfriend|naked|nude|suicid\w*|self.harm)\b/i);
});

test("time away is looked after by family", () => {
  const k = kid({ step: 20 }); const step = k.step;
  for (const n of Object.keys(k.needs) as (keyof typeof k.needs)[]) k.needs[n] = 20;
  expect(whileAway(k, 86400)).toBe(true);
  expect(Math.min(...Object.values(k.needs))).toBeGreaterThan(40);
  expect(k.step).toBe(step);
});

test("Grandma gives a rest, and then it's morning", () => {
  const g = game(); g.begin(true); while (g.view.k !== "care") g.onward();
  const s = g.kid.step; g.grandma();
  while (g.view.k !== "care") g.onward();
  expect(g.kid.step).toBe(s + 1); expect(g.kid.hour).toBeLessThan(10);
});

test("the child is kept on the device, and forgotten on request", () => {
  forget(); expect(load()).toBeNull();
  const k = kid({ step: 12 }); expect(save(k)).toBe(true);
  expect(load()!.kid).toEqual(k); expect(ageOf(load()!.kid)).toBe(STEPS[12]);
  forget(); expect(load()).toBeNull();
  localStorage.setItem("little-one:v1", "{oops"); expect(load()).toBeNull(); forget();
});

test("words read aloud leave the name out", () => {
  expect(spoken("Mia is hungry. Mia's milk is 37 °C.", "Mia")).toBe("Your child is hungry. Your child's milk is 37 degrees.");
  expect(clipOf("a")).not.toBe(clipOf("b"));
  expect(character(kid()).length).toBeGreaterThan(0);
});
