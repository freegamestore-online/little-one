import type { Sounds, Stage } from "../game/game";
import { Game } from "../game/game";
import { LAST } from "../game/ages";
import { born, clamp, plea, rng, type Kid } from "../game/sim";

export const stage = (log: string[] = []): Stage => ({
  body: (_k, o) => void log.push(`body ${o}`), go: (s, p) => void log.push(`go ${s} ${p}`), has: () => true, feel: (m) => void log.push(`feel ${m}`), light() {}, near() {}, sets() {}, poke() {},
  tool() {}, fill() {}, gesture() {}, marks() {}, walk() {}, snap: () => "data:image/jpeg;base64,x",
});
export const quiet = (said: string[] = []): Sounds => ({ noise() {}, cry() {}, giggle() {}, coo() {}, hum() {}, say: (t) => void said.push(t), chime() {} });
export const kid = (o: Partial<Parameters<typeof born>[0]> = {}): Kid => born({ name: "Mia", who: "girl", skin: 1, eyes: 1, hairColor: 2, seed: 7, ...o });
export const game = (k = kid(), log?: string[], said?: string[], r = rng(3)) => new Game(k, stage(log), quiet(said), r);

/** Does whatever the game asks for now, well or badly. */
export function doStep(g: Game, good = true) {
  const v = g.view;
  if (v.k === "act") {
    const s = v.act.steps[v.i];
    if (v.ended || v.reply) { if (v.reply && !v.reply.ok && s?.k === "dial") { g.dial(v.dial < s.lo ? 1 : -1); g.test(); } else g.next(); return; }
    if (!s) return g.next();
    if (s.k === "pick") g.answer(s.opts.findIndex((o) => o.ok === good) < 0 ? 0 : s.opts.findIndex((o) => o.ok === good));
    else if (s.k === "dial") g.test();
    else if (s.k === "drag") g.drag(0.25, true, true);
    else if (s.k === "rock") g.rock(0.25);
    else if (s.k === "tap") g.tap(s.to === "any" ? "belly" : s.to);
  } else if (v.k === "talk") {
    if (v.said) g.onward();
    else { const o = v.talk.opts; g.answer(o.reduce((a, c, i) => (good ? c.trust > o[a]!.trust : c.trust < o[a]!.trust) ? i : a, 0)); }
  } else if (v.k === "story") g.onward();
}
/** Plays from here to eighteen; `every` picks what to do in the quiet moments. */
export function grow(g: Game, how: (g: Game) => void, max = 400000) {
  let n = 0, seen = "";
  const views = new Set<string>();
  while (g.view.k !== "end" && n++ < max) {
    if (g.view.k === "care") how(g); else doStep(g);
    views.add(g.view.k === "act" ? g.view.act.id : g.view.k);
    g.tick(0.25);
    for (const [k, v] of Object.entries(g.kid.needs)) if (!(v >= 0 && v <= 100)) throw new Error(`${k} is ${v}`);
    if (clamp(g.kid.trust) !== g.kid.trust) throw new Error(`trust ${g.kid.trust}`);
    seen = `${g.kid.step} ${g.view.k} ${g.kid.asleep} ${g.kid.hour.toFixed(1)}`;
  }
  return { n, seen, views, done: g.kid.step >= LAST };
}
export const careful = (g: Game) => {
  if (!g.awake) return;
  const k = g.kid;
  if ((k.ill && !k.ill.seen) || k.due) { g.care("doctor"); return; }
  const w = plea(k);
  if (w === "ill" || w === "wind" || w === "love") g.care("love");
  else if (w) g.care(w);
  else for (const n of ["food", "extra", "clean", "love", "play", "rest"] as const) if (k.needs[n] < 45) { g.care(n); break; }
};
