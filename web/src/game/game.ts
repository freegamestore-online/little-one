import type { Mood } from "../world/actor";
import type { SpotName } from "../world/house";
import type { PoseName } from "../world/poses";
import type { Part } from "../world/world";
import type { Outfit } from "../world/wear";
import { actFor, doctor, gamesFor, MILESTONES, type Act, type Drag, type Milestone, type Noise, type PropName, type SetName, type Step } from "./acts";
import { ageText, chapterOf, extraOf, LAST, type Need } from "./ages";
import { ageOf, CHECKS, DAWN, DUSK, PACE, character, clamp, gain, illName, live, morning, needsDoctor, plea, wakings, whileAway, type Kid } from "./sim";
import { TALKS, chat, talkOf, type Choice, type Talk } from "./talks";

/** What the game asks of the picture. The 3D scene does it; tests use a stand-in. */
export interface Stage {
  body(k: Kid, outfit: Outfit): void;
  go(spot: SpotName, pose: PoseName, now?: boolean): void;
  has(spot: SpotName): boolean;
  feel(m: Mood, energy: number): void;
  light(hour: number, dim: number): void;
  near(k: number): void;
  /** Shows things; with none counted yet, `full` is how many there will be. */
  sets(s: SetName[], n: number, detail?: string, full?: number): void;
  poke(crash?: boolean): void;
  tool(p: PropName | null, to: Drag["to"] | null): void;
  fill(done: number): void;
  gesture(g: NonNullable<Extract<Step, { k: "watch" }>["gesture"]> | "startle" | "point", len?: number): void;
  marks(k: Kid): void;
  walk(on: boolean): void;
  snap(): string | undefined;
}
export interface Sounds {
  noise(n: Noise): void;
  /** 0 is silent, 1 a full cry. */
  cry(level: number, age: number): void;
  giggle(age: number): void;
  coo(age: number): void;
  hum(on: boolean): void;
  say(text: string): void;
  chime(kind: "good" | "soft" | "new" | "off"): void;
}

export type View =
  | { k: "care" }
  | { k: "act"; act: Act; i: number; part: number; reply: { t: string; ok: boolean } | null; dial: number; ended: boolean }
  | { k: "talk"; talk: Talk; said: Choice | null }
  | { k: "story"; m: Milestone }
  | { k: "end" };

const say = (s: string, k: Kid) => s.replaceAll("{n}", k.name);

export class Game {
  view: View = { k: "care" };
  tip = "";
  /** Things the child says or does, shown over the picture. */
  line = "";
  paused = false;
  version = 0;
  private hears = new Set<() => void>();
  private lineLeft = 0;
  private idleAt = 0;
  private beat = 0;
  private nagAt = 0;
  private touched = 0;
  private outfit: Outfit = "day";
  private sleepShown = false;
  private snapAt = 0;
  private helping = false;
  private pat = 0;

  constructor(public kid: Kid, private stage: Stage, private snd: Sounds, private rnd: () => number = Math.random) {}

  subscribe = (f: () => void) => { this.hears.add(f); return () => void this.hears.delete(f); };
  private tell() { this.version++; for (const f of this.hears) f(); }

  get age() { return ageOf(this.kid); }
  get awake() { return this.kid.asleep === "no"; }
  get night() { return this.kid.hour >= DUSK || this.kid.hour < 6; }

  /** Called once when the picture is ready. */
  begin(fresh: boolean, away = 0) {
    const k = this.kid;
    if (fresh) {
      // what lies before the chosen start has already happened
      for (const m of MILESTONES) if (m.at < this.age - 0.01) k.done.push(m.id);
      this.plan();
    }
    const cared = whileAway(k, away);
    this.wear(k.asleep === "night" ? "night" : "day");
    if (!this.nextStory()) this.home(true);
    if (cared) this.speak(`Welcome back. Grandma looked after ${k.name} while you were out.`, 9);
    else if (fresh && this.view.k === "care") this.speak(`This is ${k.name}, ${ageText(this.age)} old.`, 8);
    this.tell();
  }
  private plan() {
    const k = this.kid, d = k.days, s = k.step;
    k.step = Math.max(0, s - 1);
    const N = { ...k.needs };
    morning(k, () => 0.99, TALKS);
    k.step = s; k.days = d; k.needs = N; k.ill = null;
    const c = CHECKS.find((c) => c.at <= this.age + 0.01 && !k.shots.includes(c.id));
    k.due = c?.id ?? null;
  }

  private wear(o: Outfit, force = false) {
    if (!force && o === this.outfit && this.dressed) return;
    this.outfit = o; this.dressed = true;
    this.stage.body(this.kid, o);
  }
  private dressed = false;
  /** New clothes, or another haircut. */
  restyle() { this.wear(this.outfit, true); this.home(true); this.tell(); }

  speak(t: string, secs = 6, aloud = false) {
    this.line = say(t, this.kid);
    this.lineLeft = secs;
    if (aloud) this.snd.say(this.line);
    this.tell();
  }

  /** Back to ordinary life after something is over. */
  private home(now = false) {
    const k = this.kid;
    this.view = { k: "care" };
    this.stage.tool(null, null);
    this.stage.near(1);
    if (!this.awake) { this.showSleep(); return; }
    this.sleepShown = false;
    if (this.outfit !== "day" && !(this.night && this.outfit === "night")) this.wear("day");
    this.idle(now);
    this.stage.light(k.hour, 0);
  }

  private idle(now = false) {
    const a = this.age, r = this.rnd();
    const list: [SpotName, PoseName, SetName[], boolean?][] =
      a < 0.3 ? [["nest", "held", []], ["cot", "back", ["mobile"]], ["nest", "held", []]]
      : a < 0.58 ? [["rug", "back", []], ["rug", "tummy", []], ["nest", "held", []]]
      : a < 0.71 ? [["rug", "sit", ["blocks"]], ["rug", "tummy", []]]
      : a < 1.1 ? [["rug", "crawl", []], ["rug", "sit", ["blocks"]]]
      : a < 2.4 ? [["stand", "toddle", [], true], ["rug", "sit", ["blocks"]], ["stand", "toddle", []]]
      : a < 12 ? [["rug", "floor", ["blocks"]], ["rug", "book", ["book"]], ["stand", "stand", []], ["lawn", "stand", ["ball"]]]
      : [["chairside", "phone", ["phone"]], ["chairside", "chair", ["guitar"]], ["stand", "stand", []], ["chairside", "phone", ["phone"]]];
    const ill = this.kid.ill && a > 0.3;
    const night = this.night;
    let pick = ill || night ? (a < 2.4 ? list[0]! : (["bed", "back", []] as [SpotName, PoseName, SetName[]])) : list[Math.floor(r * list.length)]!;
    if (a < 1.1 && (ill || night)) pick = ["nest", "held", []];
    if (pick[0] === "lawn" && (this.kid.hour < 8 || this.kid.hour > 17)) pick = list[0]!;
    this.wear(pick[0] === "lawn" ? "out" : night ? "night" : "day");
    this.stage.go(pick[0], pick[1], now);
    this.stage.sets(pick[2], 5);
    this.stage.walk(!!pick[3]);
    this.idleAt = 34 + this.rnd() * 30;
    this.mind();
  }

  private showSleep() {
    this.sleepShown = true;
    this.wear("night");
    this.stage.walk(false);
    this.stage.go(this.age < 2.4 ? "cot" : "bed", this.age < 2.4 ? "asleepBaby" : "asleep", true);
    this.stage.sets([], 0);
    this.stage.feel("sleep", 0.1);
    this.stage.light(this.kid.hour, this.kid.asleep === "night" ? 0.85 : 0.45);
    this.snd.cry(0, this.age);
  }

  /** The face and the voice follow how things are. */
  private mind() {
    const k = this.kid, a = this.age, w = plea(k);
    if (!this.awake || this.view.k !== "care") return;
    const low = Math.min(...Object.values(k.needs));
    let m: Mood = "calm", e = 0.45 + 0.3 * k.nature.lively, cry = 0;
    if (w === "ill") { m = "ill"; e = 0.15; }
    else if (w) {
      if (a < 1.6) { m = low < 15 ? "cry" : "fuss"; cry = low < 15 ? 1 : 0.35; e = low < 15 ? 1 : 0.7; }
      else if (a < 5) { m = low < 9 ? "cry" : w === "rest" ? "sleepy" : "sad"; cry = low < 9 ? 0.7 : 0; }
      else m = w === "rest" ? "sleepy" : w === "play" ? "bored" : a > 11 && low < 12 ? "angry" : "sad";
    } else if (k.needs.rest < 40) m = "sleepy";
    else if (low > 55) m = a < 0.1 ? "wonder" : this.rnd() < 0.6 ? "smile" : "calm";
    this.stage.feel(m, e);
    this.snd.cry(cry, a);
  }

  tick(dt: number) {
    if (this.paused) return;
    const k = this.kid, v = this.view;
    dt = Math.min(dt, 0.25);
    if (this.lineLeft > 0 && (this.lineLeft -= dt) <= 0) { this.line = ""; this.tell(); }
    this.touched = Math.max(0, this.touched - dt * 0.25);
    this.beat -= dt;
    if (v.k === "care") {
      for (const e of live(k, dt, this.rnd)) this.happen(e);
      if (this.view.k !== "care") return;
      if (this.awake) {
        if ((this.idleAt -= dt) <= 0) this.idle();
        if ((this.nagAt -= dt) <= 0) { this.nagAt = 15; this.nag(); }
        this.stage.light(k.hour, 0);
      } else {
        if (!this.sleepShown) this.showSleep();
        this.stage.light(k.hour, k.asleep === "night" ? 0.85 : 0.45);
      }
      if (this.beat <= 0) { this.beat = 0.5; this.stage.marks(k); this.mind(); this.tell(); }
    } else if (v.k === "act") {
      if (!this.night) k.hour = Math.min(DUSK + 2, k.hour + dt * PACE);
      const s = v.act.steps[v.i];
      if (s && !v.ended) {
        if (s.k === "watch") this.push(dt / s.secs, dt);
        else if (this.helping && (s.k === "drag" || s.k === "rock")) this.push((dt / s.secs) * 0.8, dt);
        else if (this.helping && s.k === "tap" && (this.pat -= dt) <= 0) { this.pat = 0.6; this.tap(s.to === "any" ? "belly" : s.to); }
      }
      if (this.beat <= 0) { this.beat = 0.5; this.stage.light(k.hour, s?.dim ?? 0); }
    } else if (v.k === "story" && this.snapAt > 0 && (this.snapAt -= dt) <= 0) {
      const pic = this.stage.snap();
      k.photos.push({ step: k.step, text: say(v.m.text, k), pic });
      this.tell();
    }
  }

  private happen(e: ReturnType<typeof live>[number]) {
    const k = this.kid;
    if (e === "morning") { this.dawn(); return; }
    if (e === "nightWoke") { this.home(true); this.speak(this.age < 0.5 ? "Awake and hungry. That's normal: small tummies need milk at night too." : "Awake again. Keep it dark, quiet and short.", 10, true); this.stage.light(k.hour, 0.4); }
    if (e === "woke") { this.home(true); this.speak("Awake from the nap.", 5); this.stage.gesture("stretch"); }
    if (e === "ill") this.speak(illName(k.ill!.kind) + ".", 8);
    if (e === "better") { this.speak(`${k.name} is well again.`, 7); this.snd.chime("good"); }
    if (e === "helper") { this.speak("That was too much to wait for. Your sister has stepped in and helped. It's fine to ask for help, but don't leave it so long.", 14, true); this.snd.chime("soft"); }
    if (e === "tucked") { this.showSleep(); this.speak("It got very late, so your sister settled {n} to sleep. The same bedtime every night makes the next day easier.", 10); }
    if (e === "event" && this.awake) {
      const t = talkOf(k.event);
      if (t) this.talkTo(t);
    }
  }

  private dawn() {
    const k = this.kid;
    if (k.finished) { k.hour = DAWN; this.home(true); this.speak("Good morning.", 5); return; }
    morning(k, this.rnd, TALKS);
    this.snd.cry(0, this.age);
    this.wear("day", true);
    if (!this.nextStory()) {
      this.home(true);
      this.stage.gesture("stretch");
      this.greet();
    }
    this.tell();
  }
  private greet() {
    const k = this.kid;
    const c = CHECKS.find((c) => c.id === k.due);
    this.speak(`Good morning. ${k.name} is ${ageText(this.age)} old.${k.ill ? ` But something is wrong: ${illName(k.ill.kind).toLowerCase()}.` : c ? ` The ${c.name.toLowerCase()} is due.` : ""}`, 9);
    this.snd.chime("new");
  }

  private nextStory(): boolean {
    const k = this.kid;
    const m = MILESTONES.find((m) => m.at <= this.age + 0.01 && !k.done.includes(m.id));
    if (!m) {
      if (k.step >= LAST && !k.finished) { k.finished = true; this.view = { k: "end" }; this.snd.chime("good"); return true; }
      return false;
    }
    k.done.push(m.id);
    this.view = { k: "story", m };
    this.stage.walk(false);
    this.stage.tool(null, null);
    this.wear(m.act.spot === "lawn" ? "out" : "day");
    k.hour = Math.max(k.hour, 9);
    this.stage.light(k.hour, 0);
    this.stage.go(m.act.spot, m.act.pose, true);
    this.stage.sets(m.act.set ?? [], 5);
    this.stage.feel(m.act.mood, 0.7);
    if (m.act.gesture) this.stage.gesture(m.act.gesture, 4);
    if (m.id === "steps") this.stage.walk(true);
    this.snapAt = 1.6;
    this.snd.chime("new");
    this.snd.say(`${m.text}. ${m.note}`);
    this.tell();
    return true;
  }
  /** Closes the card for a first time. */
  onward() {
    if (this.view.k === "story") {
      if (this.snapAt > 0) { this.snapAt = 0; this.kid.photos.push({ step: this.kid.step, text: say(this.view.m.text, this.kid), pic: this.stage.snap() }); }
      if (!this.nextStory()) { this.home(true); if (this.kid.days) this.greet(); }
    } else if (this.view.k === "end") this.home(true);
    else if (this.view.k === "talk" && this.view.said) {
      const t = this.view.talk;
      this.home(true);
      this.speak(t.tip, 16);
    }
    this.tell();
  }

  // ---------------------------------------------------------------- care
  private nag() {
    const w = plea(this.kid);
    if (!w || this.lineLeft > 0) return;
    this.speak(cue(this.kid, w), 9);
  }

  /** Starts looking after one need. */
  care(n: Need | "doctor") {
    const k = this.kid;
    if (this.view.k !== "care") return;
    if (!this.awake) { this.speak(k.asleep === "night" ? "Sh. Let the night do its work." : "Sh. Sleep is when a child grows.", 4); return; }
    if (n === "rest" && k.hour < DUSK - 1.2 && k.needs.rest > (this.age < 3 ? 72 : 30)) { this.speak(this.age < 3 ? "Not tired yet: bright eyes, busy hands." : `Too early for bed. Bedtime is about half past seven.`, 6); return; }
    if (n === "food" && k.needs.food > 88) { this.speak("Turns the head away. That means: full, thank you.", 5); this.stage.gesture("nod"); return; }
    if (n === "extra" && extraOf(this.age) !== "learn" && k.needs.extra > 90) { this.speak("Still dry.", 4); return; }
    if (n === "extra" && extraOf(this.age) === "learn" && k.hour > 19) { this.speak("That's enough for today. Sleep helps to remember it.", 5); return; }
    if (k.ill && ["play", "clean"].includes(n) && this.age > 0.3) { this.speak("Not now. A sick body needs rest and drinks.", 5); return; }
    if (n === "love" && this.age >= 3.4 && k.event && k.eventAt >= 0 && !k.talked.includes(k.event)) { const t = talkOf(k.event); if (t) { this.talkTo(t); return; } }
    const act = n === "doctor" ? doctor(k, this.rnd) : actFor(n, k, this.rnd);
    if (act) this.start(act);
  }
  play(id: string) {
    const g = gamesFor(this.age).find((g) => g.id === id);
    if (g && this.view.k === "care" && this.awake) this.start(g.make(this.kid));
  }

  start(act: Act) {
    this.stage.walk(false);
    this.snd.cry(0, this.age);
    this.line = ""; this.lineLeft = 0;
    this.view = { k: "act", act, i: -1, part: 0, reply: null, dial: 0, ended: false };
    this.step();
  }
  private step() {
    const v = this.view;
    if (v.k !== "act") return;
    v.i++; v.part = 0; v.reply = null; this.helping = false;
    const s = v.act.steps[v.i];
    if (!s) { this.finish(); return; }
    if (s.outfit) this.wear(s.outfit);
    if (s.at) { this.stage.go(s.at.spot, s.at.pose, true); }
    if (s.at || s.set) this.stage.sets(s.set ?? [], s.k === "pick" ? 5 : 0, this.dish, s.k === "tap" ? s.n : 7);
    if (s.mood) this.stage.feel(s.mood, 0.5);
    this.stage.near(s.close ?? 1);
    this.stage.light(this.kid.hour, s.dim ?? 0);
    this.stage.tool(s.k === "drag" ? s.prop : null, s.k === "drag" ? s.to : null);
    if (s.k === "dial") v.dial = s.start;
    if (s.k === "watch" && s.gesture) this.stage.gesture(s.gesture, s.secs);
    this.snd.hum(false);
    this.snd.say(s.say);
    this.tell();
  }
  private dish = "pasta";
  private lastNoise = 0;

  /** Moves a step forward by a share of the whole. */
  private push(by: number, dt: number) {
    const v = this.view;
    if (v.k !== "act" || v.ended || v.reply) return;
    const s = v.act.steps[v.i];
    if (!s) return;
    const was = v.part;
    v.part = Math.min(1, v.part + by);
    this.stage.fill(v.part);
    if (was === 0) { if (s.mood === "fuss" || s.mood === "ill" || s.then === "suck") { if (s.then) this.stage.feel(s.then, 0.3); } if (s.noise === "hum") this.snd.hum(true); }
    if (was < 0.45 && v.part >= 0.45 && s.then) this.stage.feel(s.then, 0.6);
    this.lastNoise -= dt;
    if (s.noise && s.noise !== "hum" && this.lastNoise <= 0) { this.lastNoise = s.noise === "suck" ? 0.55 : s.noise === "chew" ? 0.4 : 0.35; this.snd.noise(s.noise); }
    if (v.act.id === "bath" && s.k === "drag") { this.kid.dirt = Math.min(this.kid.dirt, (1 - v.part) * 0.8); this.stage.marks(this.kid); }
    if (v.part >= 1) { this.snd.hum(false); this.snd.chime("soft"); this.step(); }
    else if (Math.floor(was * 25) !== Math.floor(v.part * 25)) this.tell();
  }
  /** The finger holds the thing at the right place for a while. */
  drag(dt: number, on: boolean, moving: boolean) {
    const v = this.view;
    if (v.k !== "act") return;
    const s = v.act.steps[v.i];
    if (s?.k !== "drag" || !on) return;
    const rub = ["sponge", "wipe", "cloth", "brush", "cream", "rattle"].includes(s.prop);
    if (rub && !moving) return;
    this.push(dt / s.secs, dt);
  }
  rock(dt: number) {
    const v = this.view;
    if (v.k !== "act") return;
    const s = v.act.steps[v.i];
    if (s?.k === "rock") this.push(dt / s.secs, dt);
  }
  tap(part: Part) {
    const v = this.view;
    if (v.k === "care") { this.stroke(part); return; }
    if (v.k !== "act") return;
    const s = v.act.steps[v.i];
    if (s?.k !== "tap" || v.reply || (s.to !== "any" && s.to !== part)) return;
    if (s.noise) this.snd.noise(s.noise);
    if (s.gesture) this.stage.gesture(s.gesture, 0.9);
    if (v.part > 0.4 && s.then === "laugh") this.snd.giggle(this.age);
    const n = Math.round(v.part * s.n) + 1;
    if (s.set) this.stage.fill(n / s.n);
    this.stage.poke(s.n === 1);
    this.push(1 / s.n + 1e-4, 0);
  }
  /** Lets the game do this step by itself, for small or tired hands. */
  help() { this.helping = true; this.tell(); }
  get helped() { return this.helping; }

  answer(i: number) {
    const v = this.view;
    if (v.k === "talk") {
      if (v.said) return;
      const c = v.talk.opts[i];
      if (!c) return;
      v.said = c;
      gain(this.kid, c.n ?? {}, c.h, c.trust);
      this.kid.talked.push(v.talk.id);
      if (c.trust > 0 && v.talk.keep) this.kid.notes.push(v.talk.keep);
      this.kid.event = null; this.kid.eventAt = 0;
      if (c.pose) this.stage.go(v.talk.spot, c.pose, false);
      this.stage.feel(c.mood, 0.6);
      this.snd.chime(c.trust > 1 ? "good" : c.trust < -1 ? "off" : "soft");
      this.snd.say(say(c.r, this.kid));
      this.tell();
      return;
    }
    if (v.k !== "act" || v.reply) return;
    const s = v.act.steps[v.i];
    if (s?.k !== "pick") return;
    const o = s.opts[i];
    if (!o) return;
    v.reply = { t: o.r, ok: o.ok };
    if (o.tag) this.dish = o.tag;
    if (o.ok) {
      gain(this.kid, o.n ?? {}, o.h);
      if (s.learn) this.kid.notes.push(`q:${s.learn}`);
      this.snd.chime("good");
      if (s.mood !== "ill") this.stage.feel(s.then ?? "smile", 0.6);
    } else { this.snd.chime("off"); this.stage.feel(s.mood === "ill" ? "ill" : "fuss", 0.6); }
    this.snd.say(o.r);
    this.tell();
  }
  /** After an answer: on with it, or another try. */
  next() {
    const v = this.view;
    if (v.k !== "act") return;
    if (v.ended) { this.home(true); this.tell(); return; }
    if (!v.reply) return;
    if (v.reply.ok) this.step();
    else { v.reply = null; const s = v.act.steps[v.i]; if (s?.mood) this.stage.feel(s.mood, 0.5); this.tell(); }
  }
  dial(by: number) {
    const v = this.view;
    if (v.k !== "act") return;
    const s = v.act.steps[v.i];
    if (s?.k !== "dial") return;
    v.dial = clamp(v.dial + by * s.step, s.min, s.max);
    v.reply = null;
    this.snd.noise("splash");
    this.tell();
  }
  /** Tests the water. */
  test() {
    const v = this.view;
    if (v.k !== "act") return;
    const s = v.act.steps[v.i];
    if (s?.k !== "dial") return;
    if (v.dial < s.lo) v.reply = { t: s.low, ok: false };
    else if (v.dial > s.hi) v.reply = { t: s.high, ok: false };
    else v.reply = { t: `${v.dial} °C. Just right: 37 to 38 is safe.`, ok: true };
    this.snd.chime(v.reply.ok ? "good" : "off");
    this.snd.say(v.reply.t);
    this.tell();
  }
  /** Leaves an activity halfway. */
  stop() {
    if (this.view.k !== "act") return;
    this.snd.hum(false);
    this.home(true);
    this.tell();
  }

  private finish() {
    const v = this.view;
    if (v.k !== "act") return;
    const k = this.kid, a = v.act;
    v.ended = true;
    this.stage.tool(null, null);
    this.stage.near(1);
    gain(k, a.gives ?? {}, a.habits, a.trust ?? 0);
    k.low = 0;
    this.snd.chime("good");
    if (a.end === "sleep") {
      const late = k.hour >= DUSK - 1.5 || k.hour < 5;
      if (late && k.hour < 23) k.wakes = wakings(k);
      k.asleep = late ? "night" : "nap";
      this.home(true);
      this.speak(late ? "Asleep. You could rest now too." : "Asleep. A little nap.", 6);
      return;
    }
    if (a.end === "washed") k.dirt = 0;
    if (a.end === "checked" && k.due) { k.shots.push(k.due); k.due = null; }
    if ((a.end === "doctored" || a.end === "cared") && k.ill) { if (a.end === "doctored" || !needsDoctor(k)) k.ill.seen = true; k.ill.care++; k.ill.left *= 0.55; }
    if (a.end === "school") {
      k.hour = Math.max(k.hour, 15.2);
      gain(k, { food: -34, play: -12, love: -14, clean: -14, rest: -16 });
      this.home(true);
      this.speak(schoolNews(k, this.rnd), 11);
      return;
    }
    this.home(true);
    this.speak(a.done, 7);
    if (this.age > 0.12) { this.stage.feel("smile", 0.6); this.beat = 4; if (this.age < 5 && this.rnd() < 0.6) this.snd.coo(this.age); }
  }

  // ---------------------------------------------------------------- talking and touching
  talkTo(t: Talk) {
    this.view = { k: "talk", talk: t, said: null };
    this.snd.cry(t.mood === "cry" ? 0.5 : 0, this.age);
    this.line = "";
    this.stage.walk(false);
    this.stage.tool(null, null);
    const spot = this.stage.has(t.spot) ? t.spot : "stand";
    this.wear(spot === "lawn" ? "out" : spot === "bed" ? "night" : "day");
    this.stage.go(spot, spot === t.spot ? t.pose : "stand", true);
    this.stage.sets(t.pose === "phone" ? ["phone"] : t.pose === "desk" ? ["laptop"] : [], 0);
    this.stage.light(spot === "bed" ? 20.5 : this.kid.hour, spot === "bed" ? 0.3 : 0);
    this.stage.feel(t.mood, 0.6);
    this.snd.say(say(t.say, this.kid));
    this.tell();
  }

  private stroke(part: Part) {
    const k = this.kid, a = this.age;
    if (part === "none") return;
    if (!this.awake) { this.speak("Sh…", 2); return; }
    this.touched++;
    if (this.touched < 7) gain(k, { love: 1.6, play: 0.6 }, {}, 0.05);
    if (plea(k)) { if (a < 1.6) this.speak("A gentle hand helps, but something is still wrong.", 4); return; }
    if (a >= 12) {
      if (this.touched > 3) { this.stage.feel("bored", 0.4); this.speak("“Okay, okay. Enough.”", 3); }
      else { this.stage.feel("smile", 0.5); if (this.touched <= 1.2) this.speak(chat(a, k.trust, this.rnd), 6); }
      this.beat = 3; return;
    }
    if (a >= 3.4 && this.touched <= 1.2) { this.stage.feel("talk", 0.6); this.speak(chat(a, k.trust, this.rnd), 6); this.beat = 3; return; }
    if (part === "handL" || part === "handR") { this.speak(a < 0.4 ? "Tiny fingers close around yours and hold on tight." : "High five!", 4); if (a > 1) this.stage.gesture("wave", 1.5); }
    if (part === "footL" || part === "footR") this.stage.gesture("startle");
    if (a > 0.3) { this.stage.feel("laugh", 0.9); this.snd.giggle(a); } else { this.stage.feel(a < 0.1 ? "wonder" : "smile", 0.6); this.snd.coo(a); }
    this.beat = 2.6;
  }
  end() { this.view = { k: "end" }; this.tell(); }

  /** Asks for help: Grandma takes the rest of the day, and it is morning again. */
  grandma() {
    const k = this.kid;
    if (this.view.k !== "care") return;
    k.low = 0; k.asleep = "no"; k.wakes = 0;
    for (const n in k.needs) k.needs[n as Need] = Math.max(k.needs[n as Need], 64);
    this.dawn();
    if (this.view.k === "care") this.speak(`Grandma took the rest of the day. ${k.name} is ${ageText(this.age)} old now.`, 9);
  }
}

/** How a child shows what is wrong. Babies show signs, and later there are words. */
export function cue(k: Kid, w: NonNullable<ReturnType<typeof plea>>): string {
  const a = ageOf(k), c = chapterOf(a);
  if (w === "ill") return a < 2 ? "Not quite right today: warm, quiet and clingy. Tap Doctor." : "“I don't feel good.” Tap Doctor.";
  if (c === "newborn" || c === "baby") return {
    food: "Turning the head, sucking on fists. What could that mean?",
    rest: "Yawning, staring into space, rubbing eyes. What could that mean?",
    extra: "Wriggling, red in the face, and there is a smell…",
    clean: "Milk in the folds of the neck. Time for warm water.",
    love: "Fussing, and quiet as soon as you come near.",
    play: "Fed, dry and wide awake, looking for something to do.",
    wind: "Pulling up the knees after a feed.",
  }[w];
  if (c === "toddler") return {
    food: "“Nana! Nana!”", rest: "Everything is wrong now, even the good things. Tired?", extra: a < 2 ? "Walking oddly, with a full nappy." : "Hopping from one foot to the other.",
    clean: "Jam in the hair, sand in the ears.", love: "“Up! Up!”", play: "“Play me!”", wind: "",
  }[w];
  if (c === "child") return {
    food: "“I'm hungry. Really, really hungry.”", rest: "“I'm NOT tired.” The eyes say something else.", extra: a < 5 ? "“What's that? And that?”" : "The school things haven't been touched yet.",
    clean: "Mud up to the elbows. It was a good day.", love: "“Can you come and sit with me?”", play: "“I'm bored.”", wind: "",
  }[w];
  return {
    food: "“Is there anything to eat?” The fridge door has been open for a while.", rest: "Head on the arms, eyes half closed.", extra: "“It's due tomorrow. I forgot.”",
    clean: "The hoodie could stand up by itself.", love: "The door is open just a little. That's an invitation.", play: "Four hours on the same chair.", wind: "",
  }[w];
}

function schoolNews(k: Kid, r: () => number): string {
  const h = k.habits, a = ageOf(k);
  const lines = [
    h.learn > 60 ? "“I got nearly everything right!”" : h.learn < 40 ? "“I didn't get the maths. At all.”" : "“It was okay. We did rivers.”",
    h.kind > 60 ? "“There's a new kid. We sat together.”" : h.kind < 40 ? "“Nobody wanted to be in my team.”" : "“We played tag the whole break.”",
    h.sleep < 40 ? "“I nearly fell asleep in reading.”" : a < 12 ? "“I swapped my apple for a sticker.”" : "“The bus was full. I walked with friends.”",
  ];
  return "Home from school. " + lines[Math.floor(r() * lines.length)]!;
}

const listing = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")}, or ${a.at(-1)}`);

/** The letter at the end, put together from the days there were. */
export function letter(k: Kid): string[] {
  const c = character(k);
  const kept = k.notes.filter((n) => !n.startsWith("q:"));
  const out = [
    "Hi,",
    `I'm eighteen today, and I wanted to write this down before I get shy about it.`,
    k.photos.length > 8 ? "I looked through the album last night. I don't remember the first pages, but you were in all of them, behind the camera." : "You have been there for a lot of it, and I noticed.",
    ...(kept.length ? [`I won't forget ${listing(kept.slice(-3))}.`] : []),
    k.trust > 62 ? "I could always tell you things. Not everybody has that." : k.trust > 38 ? "We didn't always understand each other. But you kept knocking on the door." : "It wasn't always easy between us. I'd like us to try again, as two grown-ups.",
    ...(k.helped ? ["Say thank you to the family too. They stepped in when it got too much, and that was right."] : []),
    `People say I'm ${c[0]}, ${c[1]} and ${c[2]}. I think I know where some of it comes from.`,
    "See you on Sunday. I'll cook.",
    k.name,
  ];
  return out;
}
