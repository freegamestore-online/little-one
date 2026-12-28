import type { Mood } from "../world/actor";
import type { PoseName } from "../world/poses";
import type { SpotName } from "../world/house";
import type { Part } from "../world/world";
import type { Outfit } from "../world/wear";
import { CHECKS, ageOf, needsDoctor, type Habit, type Kid } from "./sim";
import { extraOf, type Need } from "./ages";

export type PropName = "bottle" | "spoon" | "cup" | "sponge" | "wipe" | "cream" | "brush" | "syringe" | "thermometer" | "stethoscope" | "rattle" | "cloth" | "book" | "dummy" | "teddy" | "fork";
export type SetName = "blocks" | "bubbles" | "ball" | "plate" | "bowl" | "towel" | "book" | "guitar" | "peek" | "laptop" | "phone" | "backpack" | "mobile";
export type Noise = "suck" | "pat" | "splash" | "scrub" | "hum" | "chew" | "rustle" | "beep" | "heart" | "rattle" | "pop" | "knock" | "click" | "strum" | "bounce";

interface Base {
  say: string;
  at?: { spot: SpotName; pose: PoseName };
  outfit?: Outfit;
  dim?: number;
  mood?: Mood;
  /** Things that stand in the scene during this step and after. */
  set?: SetName[];
  close?: number;
  noise?: Noise;
  then?: Mood;
}
export interface Pick extends Base { k: "pick"; opts: { t: string; r: string; ok: boolean; h?: Partial<Record<Habit, number>>; n?: Partial<Record<Need, number>>; tag?: string }[]; learn?: string }
export interface Drag extends Base { k: "drag"; prop: PropName; to: Part | "hips" | "body" | "chest" | "view"; secs: number }
export interface Tap extends Base { k: "tap"; to: Part | "any"; n: number; gesture?: "clap" | "jump" | "wave" | "hug" | "nod" | "stretch" | "startle" | "point" }
export interface Rock extends Base { k: "rock"; secs: number }
export interface Dial extends Base { k: "dial"; unit: string; min: number; max: number; lo: number; hi: number; start: number; step: number; low: string; high: string }
export interface Watch extends Base { k: "watch"; secs: number; gesture?: "clap" | "jump" | "wave" | "hug" | "nod" | "stretch" | "yawn" | "cough" }
export type Step = Pick | Drag | Tap | Rock | Dial | Watch;

export interface Act {
  id: string;
  title: string;
  steps: Step[];
  gives?: Partial<Record<Need, number>>;
  habits?: Partial<Record<Habit, number>>;
  trust?: number;
  /** What to do when all steps are done, beyond the numbers. */
  end?: "sleep" | "school" | "cared" | "doctored" | "checked" | "washed" | "changed";
  done: string;
}

const pick = (say: string, opts: Pick["opts"], more: Partial<Pick> = {}): Pick => ({ k: "pick", say, opts, ...more });
const shuffle = <T,>(a: T[], r: () => number) => a.map((x) => [r(), x] as const).sort((p, q) => p[0] - q[0]).map((x) => x[1]);

/** Questions about care are asked until they have been answered once or twice, and then only now and then. */
const quiz = (k: Kid, id: string, r: () => number, step: Pick): Pick[] => {
  const known = k.notes.filter((n) => n === `q:${id}`).length;
  return known < 1 || r() < 0.12 ? [{ ...step, learn: id, opts: shuffle(step.opts, r) }] : [];
};

// ---------------------------------------------------------------- food
export function feed(k: Kid, r: () => number): Act {
  const a = ageOf(k);
  const night = k.hour > 20 || k.hour < 6;
  const dim = night ? 0.45 : 0;
  if (a < 0.5 || (night && a < 1.1)) return {
    id: "milk", title: night ? "Night feed" : "Milk", gives: { food: 86, love: 10 }, habits: { food: 1 }, trust: 1.4, done: "Full, warm and close to you.",
    steps: [
      ...quiz(k, "warm", r, pick("Shake a few drops on your wrist first. How should the milk feel?", [
        { t: "Just warm", r: "That's right. Never use a microwave, it leaves hot spots.", ok: true },
        { t: "Nice and hot", r: "Too hot. It would burn that little mouth. Let it cool.", ok: false },
        { t: "Straight from the fridge", r: "Safe, but most babies like it just warm.", ok: false }], { at: { spot: "nest", pose: "held" }, dim, mood: "fuss", close: 0.74 })),
      { k: "drag", say: "Hold the head up and bring the teat to the lips.", prop: "bottle", to: "mouth", secs: a < 0.2 ? 11 : 8, at: { spot: "nest", pose: "held" }, dim, mood: "fuss", then: "suck", noise: "suck", close: 0.74 },
      { k: "tap", say: "Pat gently to bring up the wind.", to: "any", n: 7, at: { spot: "nest", pose: "held" }, mood: "calm", then: "smile", noise: "pat" },
    ],
  };
  if (a < 1.1) return {
    id: "solids", title: "First foods", gives: { food: 82, play: 6 }, habits: { food: 4 }, trust: 1, done: "More on the bib than in the tummy, and that's fine.",
    steps: [
      ...quiz(k, "solids", r, pick("What goes in the bowl?", [
        { t: "Mashed lentils and vegetables", r: "Good. Food with iron comes first, from about six months.", ok: true },
        { t: "Porridge with honey", r: "No honey before the first birthday. It can make babies very ill.", ok: false },
        { t: "Whole grapes and nuts", r: "Those can choke. Cut round food small, and no whole nuts before five.", ok: false }], { at: { spot: "high", pose: "chair" }, set: ["bowl"], mood: "wonder" })),
      { k: "drag", say: "Bring the spoon close, and wait until the mouth opens.", prop: "spoon", to: "mouth", secs: 8, at: { spot: "high", pose: "chair" }, set: ["bowl"], mood: "wonder", then: "eat", noise: "chew", close: 0.76 },
      { k: "drag", say: "A few sips of water from the cup.", prop: "cup", to: "mouth", secs: 3, mood: "smile", then: "suck", noise: "suck" },
    ],
  };
  const little = a < 3.4, teen = a >= 12;
  const spot: SpotName = a < 2.4 ? "high" : "meal";
  const foods = shuffle([
    { t: "Pasta with tomato and beans", r: "Filling, and it lasts all afternoon.", ok: true, tag: "pasta", h: { food: 3 }, n: { food: 8 } },
    { t: "Vegetables with rice and egg", r: "All the colours. One new thing on the plate.", ok: true, tag: "veg", h: { food: 6 }, n: { food: 4 } },
    { t: "Toast, egg and tomato", r: "Quick and good.", ok: true, tag: "toast", h: { food: 2 }, n: { food: 0 } },
    { t: "Salad with chicken", r: "Fresh and crunchy.", ok: true, tag: "salad", h: { food: 5 }, n: { food: 0 } },
  ], r).slice(0, 2);
  return {
    id: "meal", title: teen ? "Cook together" : "Time to eat", gives: { food: 78, love: 8 }, trust: 1, habits: teen ? { tidy: 2 } : {}, done: teen ? "You ate at the same table, and the phones stayed away." : "A clean plate, more or less.",
    steps: [
      pick(teen ? "What do you cook?" : "What's on the plate?", [...foods, { t: "Cake and sweets", r: "Hooray! Hungry again in an hour, though.", ok: true, tag: "treat", h: { food: -6 }, n: { food: -26 } }], { at: { spot, pose: "chair" }, mood: "wonder" }),
      little
        ? { k: "drag", say: "Offer a spoonful, then let your toddler have a go.", prop: "spoon", to: "mouth", secs: 7, set: ["plate"], mood: "wonder", then: "eat", noise: "chew" }
        : { k: "watch", say: teen ? "Eat together and hear about the day." : "Sit down and eat together.", secs: 6, set: ["plate"], mood: "eat", noise: "chew" },
      { k: "drag", say: "And a glass of water.", prop: "cup", to: "mouth", secs: 3, mood: "smile", then: "suck", noise: "suck" },
    ],
  };
}

// ---------------------------------------------------------------- sleep
export function sleep(k: Kid, r: () => number): Act {
  const a = ageOf(k);
  if (a < 2.4) {
    const cot = { spot: "cot" as const, pose: "backCalm" as const };
    return {
      id: "cot", title: k.hour > 18 ? "Bedtime" : "Nap", habits: { sleep: 3 }, trust: 1, end: "sleep", done: "Asleep.",
      steps: [
        ...quiz(k, "cot", r, pick("What goes into the cot?", [
          { t: "Only your baby, in a sleeping bag", r: "Yes. A clear cot with a firm, flat mattress is the safe one.", ok: true },
          { t: "A pillow and a teddy", r: "Not yet. Soft things near the face can stop a baby breathing well.", ok: false },
          { t: "A big warm blanket", r: "It can slip over the face. A sleeping bag stays in place.", ok: false }], { at: cot, outfit: "night", mood: "sleepy", dim: 0.25 })),
        ...(a < 1.1 ? quiz(k, "back", r, pick("How do you lay your baby down?", [
          { t: "On the back", r: "Always on the back, for every sleep, day and night.", ok: true },
          { t: "On the tummy", r: "Tummy is for playtime, when you are watching. For sleep: the back.", ok: false },
          { t: "On the side", r: "Babies can roll from the side to the tummy. For sleep: the back.", ok: false }], { at: cot, outfit: "night", mood: "sleepy", dim: 0.25 })) : []),
        { k: "rock", say: "Stroke slowly from side to side and hum.", secs: 7 - k.habits.sleep / 40, at: cot, outfit: "night", dim: 0.72, mood: "sleepy", noise: "hum" },
      ],
    };
  }
  const bed = { spot: "bed" as const, pose: "back" as const };
  if (a < 12) return {
    id: "bed", title: "Bedtime", habits: { sleep: 4, tidy: 1, learn: 2 }, trust: 2, end: "sleep", done: "Fast asleep before the last page.", gives: { love: 14 },
    steps: [
      { k: "drag", say: "Teeth first. Brush in small circles for two minutes.", prop: "brush", to: "mouth", secs: 6, at: { spot: "basin", pose: "stand" }, outfit: "night", mood: "calm", then: "wonder", noise: "scrub", close: 0.74 },
      { k: "watch", say: "One story. You do all the voices.", secs: 6, at: bed, dim: 0.3, mood: "smile", noise: "rustle", then: "sleepy" },
      { k: "rock", say: "Stroke the hair and say good night.", secs: 4, at: bed, dim: 0.75, mood: "sleepy", noise: "hum" },
    ],
  };
  return {
    id: "teenbed", title: "Good night", habits: { sleep: 3 }, trust: 1, end: "sleep", done: "Lights out.",
    steps: [
      pick("It's getting late, and the phone is still buzzing.", [
        { t: "“Phones to the kitchen. Mine too”", r: "“Fine.” And tomorrow it will be easier to get up.", ok: true, h: { screens: 5, sleep: 5 } },
        { t: "“Ten more minutes”", r: "“Thanks.” It was twenty.", ok: true, h: { screens: -2, sleep: -2 } },
        { t: "Say nothing", r: "The blue light stays on for a long time.", ok: true, h: { screens: -6, sleep: -6 } }], { at: { spot: "chairside", pose: "phone" }, outfit: "night", mood: "bored", dim: 0.3 }),
      { k: "watch", say: "“Night.” A teenager needs eight to ten hours.", secs: 3, at: bed, dim: 0.75, mood: "sleepy", gesture: "yawn" },
    ],
  };
}

// ---------------------------------------------------------------- nappy, potty, school
export function extra(k: Kid, r: () => number): Act {
  const a = ageOf(k), what = extraOf(a);
  if (what === "nappy") {
    const at = { spot: "table" as const, pose: "back" as const };
    const dim = k.hour > 20 || k.hour < 6 ? 0.45 : 0;
    return {
      id: "nappy", title: "Fresh nappy", gives: { extra: 92, clean: 5 }, trust: 1, done: "Dry and comfortable. Now wash your hands.",
      steps: [
        ...quiz(k, "wipe", r, pick("Everything is ready within reach. Which way do you wipe?", [
          { t: "From front to back", r: "Right. That keeps germs away from where they do harm.", ok: true },
          { t: "From back to front", r: "The other way round. Front to back keeps germs away.", ok: false },
          { t: "Fetch the wipes from the next room", r: "Never leave a baby alone up here, not for a second.", ok: false }], { at, set: ["towel"], mood: "fuss", dim })),
        { k: "drag", say: "Keep one hand on your baby, and wipe gently under the towel.", prop: "wipe", to: "hips", secs: 5, at, set: ["towel"], mood: "fuss", then: "wonder", noise: "rustle", dim },
        { k: "drag", say: "Pat dry. A little cream keeps the skin from getting sore.", prop: "cream", to: "hips", secs: 3, mood: "wonder" },
        { k: "tap", say: "Close the tabs: snug, with room for two fingers.", to: "any", n: 2, mood: "smile", noise: "click", then: "smile" },
      ],
    };
  }
  if (what === "potty") return {
    id: "potty", title: "Potty time", gives: { extra: 88 }, habits: { tidy: 3, brave: 2 }, trust: 1.5, done: "Done, dry and very proud.",
    steps: [
      ...quiz(k, "potty", r, pick("Hopping from foot to foot. What now?", [
        { t: "“Let's go to the potty, now”", r: "Just in time! Then a few quiet minutes with the door closed.", ok: true },
        { t: "“Wait until after lunch”", r: "Too long. A toddler can hold on for only a minute or so.", ok: false },
        { t: "Make them sit until it works", r: "Forcing makes it scary. A few minutes are enough, then try later.", ok: false }], { at: { spot: "stand", pose: "stand" }, mood: "fuss" })),
      { k: "watch", say: "You wait outside the door. “I did it!”", secs: 3, at: { spot: "basin", pose: "stand" }, mood: "proud", gesture: "clap" },
      { k: "tap", say: "Now soap and water, for as long as it takes to sing Happy Birthday twice.", to: "any", n: 8, mood: "smile", noise: "splash" },
    ],
  };
  if (a < 5) {
    const n = 2 + Math.floor(r() * (a < 4 ? 3 : 6));
    const wrong = shuffle([n - 1, n + 1, n + 2], r).slice(0, 2);
    return {
      id: "count", title: "Learn by playing", gives: { extra: 70, play: 12 }, habits: { learn: 5 }, trust: 1, done: "Counting everything in sight now.",
      steps: [
        { k: "tap", say: `Tap to add blocks. Count out loud up to ${n}.`, to: "any", n, at: { spot: "rug", pose: "sit" }, set: ["blocks"], mood: "wonder", noise: "knock" },
        pick("“How many are there?”", shuffle([{ t: `${n}`, r: "“Yes! I counted them all!”", ok: true }, ...wrong.map((w) => ({ t: `${w}`, r: "Count them again, one finger for each block.", ok: false }))], r), { mood: "talk" }),
      ],
    };
  }
  if (k.hour < 10) return {
    id: "school", title: "Off to school", gives: { extra: 45 }, habits: { learn: 3, brave: 1 }, trust: 1, end: "school", done: "Home again. What a day.",
    steps: [
      pick(a < 12 ? "What goes into the bag?" : "“I'm late! Where's my stuff?”", a < 12 ? [
        { t: "Water, lunch and a sun hat", r: "Everything for a long day.", ok: true, h: { tidy: 1 } },
        { t: "Let your child pack, with a list", r: "Slower, but tomorrow it goes by itself.", ok: true, h: { tidy: 5, brave: 2 } }] : [
        { t: "“Check the hook by the door”", r: "“Found it. Thanks. Bye!”", ok: true, h: { tidy: 4 } },
        { t: "Run around and find it all", r: "Everything is there. Except that it was your job again.", ok: true, h: { tidy: -4 } }], { at: { spot: "stand", pose: "stand" }, outfit: "out", mood: "calm" }),
      { k: "tap", say: a < 8 ? "Wave at the gate, until the hat is out of sight." : "“See you at three.”", to: "any", n: 2, mood: "smile", gesture: "wave" },
    ],
  };
  const qs = [0, 1, 2].map(() => sum(a, r));
  return {
    id: "homework", title: "Homework", gives: { extra: 62 }, habits: { learn: 5 }, trust: 1.5, done: "Finished, and it was done by the right person.",
    steps: qs.map((q, i) => pick(`${i === 0 ? "“Can you check this with me?” " : ""}${q.q}`, shuffle([{ t: q.a, r: i === 2 ? "“That was the last one!”" : "“Got it.”", ok: true }, ...q.no.map((w) => ({ t: w, r: "“Hm, let me try that again.”", ok: false }))], r), i ? { mood: "wonder" } : { at: { spot: "chairside" as const, pose: "desk" as const }, set: ["book"], mood: "wonder" })),
  };
}

/** A question from school that fits the age. */
export function sum(age: number, r: () => number): { q: string; a: string; no: string[] } {
  const n = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const near = (v: number, d: number) => { const s = new Set<number>(); while (s.size < 2) { const w = v + (r() < 0.5 ? -1 : 1) * n(1, d); if (w !== v && w >= 0) s.add(w); } return [...s].map(String); };
  if (age < 7) { const a = n(2, 9), b = n(1, 8); return { q: `${a} + ${b} = ?`, a: `${a + b}`, no: near(a + b, 3) }; }
  if (age < 8.5) { const a = n(21, 78), b = n(5, 19); return { q: `${a} − ${b} = ?`, a: `${a - b}`, no: near(a - b, 10) }; }
  if (age < 10.5) { const a = n(3, 9), b = n(4, 9); return { q: `${a} × ${b} = ?`, a: `${a * b}`, no: near(a * b, 6) }; }
  if (age < 12) { const d = [2, 4, 5][n(0, 2)]!, m = n(3, 9); return { q: `What is 1/${d} of ${d * m}?`, a: `${m}`, no: near(m, 3) }; }
  if (age < 14) { const p = [10, 20, 25, 50][n(0, 3)]!, t = n(2, 9) * 20; return { q: `${p}% of ${t} = ?`, a: `${(p * t) / 100}`, no: near((p * t) / 100, 8) }; }
  const x = n(2, 9), a = n(2, 6), b = n(1, 12);
  return { q: `${a}x + ${b} = ${a * x + b}. What is x?`, a: `${x}`, no: near(x, 3) };
}

// ---------------------------------------------------------------- bath and wash
export function clean(k: Kid, r: () => number): Act {
  const a = ageOf(k);
  if (a < 5) {
    const pose: PoseName = a < 0.5 ? "held" : "sit";
    return {
      id: "bath", title: "Bath time", gives: { clean: 100, play: 12, love: 6 }, trust: 1.5, end: "washed", habits: { tidy: 1 }, done: "Clean, dry and smelling of soap.",
      steps: [
        { k: "dial", say: "Fill the bath, then test it with your elbow. Find a safe warmth.", unit: "°C", min: 28, max: 46, lo: 37, hi: 38, start: 31 + Math.floor(r() * 3), step: 1, low: "Too cool. A wet baby gets cold quickly.", high: "Too hot! Water can burn a child in seconds. Always test it." },
        { k: "drag", say: "Face first, then down to the toes. Never leave a child alone in water.", prop: "sponge", to: "body", secs: 11, at: { spot: "tub", pose }, outfit: "bath", mood: "wonder", then: "smile", noise: "scrub" },
        { k: "tap", say: a < 1 ? "Splash a little. It feels wonderful." : "Splash!", to: "any", n: 5, mood: "smile", then: "laugh", noise: "splash", gesture: a > 0.6 ? "clap" : undefined },
      ],
    };
  }
  return {
    id: "wash", title: "Wash and brush", gives: { clean: 92 }, trust: 0.5, end: "washed", habits: { tidy: 3 }, done: a < 12 ? "Squeaky clean, behind the ears too." : "Shower, fresh shirt, much better.",
    steps: [
      { k: "drag", say: "Brush every side of every tooth. Small circles, two minutes.", prop: "brush", to: "mouth", secs: 6, at: { spot: "basin", pose: "stand" }, mood: "calm", then: "wonder", noise: "scrub", close: 0.74 },
      a < 12
        ? { k: "drag", say: "Now the face, with a warm cloth.", prop: "cloth", to: "head", secs: 5, mood: "yuck", then: "calm", noise: "splash", close: 0.74 }
        : pick("“What do I do about these spots?”", [
          { t: "Mild soap twice a day, hands off", r: "Squeezing makes them worse. If they stay or hurt, see a doctor.", ok: true, h: { tidy: 2 } },
          { t: "Scrub hard", r: "That makes the skin sore, and the spots angrier.", ok: false }], { mood: "bored" }),
    ],
  };
}

// ---------------------------------------------------------------- love
export function love(k: Kid, r: () => number): Act {
  const a = ageOf(k);
  if (a < 1.1) return {
    id: "cuddle", title: "Cuddle", gives: { love: 74, rest: 2 }, habits: { brave: 2 }, trust: 2.4, done: "The breathing slows down, and so does yours.",
    steps: [
      ...quiz(k, "cry", r, pick("The crying won't stop, and you are worn out. What is always safe?", [
        { t: "Lay your baby in the cot, step out, breathe, ask for help", r: "Yes. Every parent needs that sometimes. A few minutes of crying do no harm.", ok: true },
        { t: "Shake a little to make it stop", r: "Never. Shaking can badly hurt a baby's brain, even once.", ok: false },
        { t: "Hold on all night, alone", r: "You matter too. Put your baby down safely and ask someone to help.", ok: false }], { at: { spot: "nest", pose: "held" }, mood: "fuss" })),
      { k: "rock", say: "Hold close, sway slowly and hum.", secs: 7, at: { spot: "nest", pose: "held" }, mood: "fuss", then: "calm", noise: "hum", close: 0.74 },
      { k: "tap", say: a < 0.12 ? "Stroke a cheek. Newborns see best at 20 to 30 centimetres." : "Smile, talk, and wait for the answer.", to: "any", n: 3, mood: "wonder", then: a < 0.1 ? "calm" : "smile" },
    ],
  };
  return {
    id: "hug", title: a < 3.4 ? "Big hug" : "Time together", gives: { love: 66 }, habits: { kind: 3 }, trust: 2.4, done: a < 12 ? "That was exactly what was needed." : "A short hug. It still counts.",
    steps: a < 12 ? [
      { k: "tap", say: "Open your arms.", to: "any", n: 1, at: { spot: a < 3.4 ? "stand" : "rug", pose: a < 2 ? "toddle" : a < 3.4 ? "stand" : "floor" }, mood: "smile", gesture: "hug" },
      { k: "rock", say: "Sing the silly song together.", secs: 6, mood: "laugh", noise: "hum" },
    ] : [
      pick("Twenty minutes, just for the two of you.", [
        { t: "Go for a walk", r: "Side by side it's easier to talk.", ok: true, h: { active: 3, kind: 2 } },
        { t: "Listen to their music", r: "“You actually like it?” You do, a bit.", ok: true, h: { kind: 3 } },
        { t: "Give advice", r: "“Mhm.” The eyes drift to the window.", ok: true, h: { kind: -1 }, n: { love: -30 } }], { at: { spot: "chairside", pose: "chair" }, mood: "calm" }),
      { k: "watch", say: "You don't need to say much.", secs: 5, mood: "talk" },
    ],
  };
}

// ---------------------------------------------------------------- play
export interface Game { id: string; name: string; from: number; to: number; make: (k: Kid) => Act }
const game = (id: string, name: string, from: number, to: number, habits: Act["habits"], done: string, steps: (a: number) => Step[], gives: Act["gives"] = {}): Game =>
  ({ id, name, from, to, make: (k) => ({ id: `play:${id}`, title: name, gives: { play: 74, ...gives }, habits, trust: 1.6, done, steps: steps(ageOf(k)) }) });
export const GAMES: Game[] = [
  game("faces", "Funny faces", 0, 0.45, { kind: 2 }, "Your face is the best toy of all.", (a) => [
    { k: "tap", say: "Come close, stick out your tongue, and wait. Babies copy.", to: "any", n: 6, at: { spot: "nest", pose: "held" }, mood: "wonder", then: a < 0.1 ? "wonder" : "smile", close: 0.74 }], { love: 14 }),
  game("tummy", "Tummy time", 0, 0.75, { active: 5 }, "Strong neck, strong arms. Rolling and crawling start here.", () => [
    { k: "drag", say: "On the tummy, awake, and you on the floor too. Move the rattle slowly.", prop: "rattle", to: "view", secs: 10, at: { spot: "rug", pose: "tummy" }, mood: "wonder", then: "smile", noise: "rattle" }], { rest: -4 }),
  game("peek", "Peekaboo", 0.35, 2, { brave: 4 }, "You went away, and you came back. That's a big idea.", () => [
    { k: "tap", say: "Hide behind the cloth. Tap: peekaboo!", to: "any", n: 6, at: { spot: "nest", pose: "held" }, set: ["peek"], mood: "wonder", then: "laugh", noise: "pop" }]),
  game("rattle", "Reach and grab", 0.25, 1.1, { active: 4 }, "Got it, shook it, tasted it.", () => [
    { k: "drag", say: "Hold the rattle where small hands can nearly reach it.", prop: "rattle", to: "view", secs: 8, at: { spot: "nest", pose: "held" }, mood: "wonder", then: "laugh", noise: "rattle" }]),
  game("blocks", "Towers", 0.9, 5, { learn: 4 }, "Built it, and knocked it down. Twice.", (a) => [
    { k: "tap", say: "Tap to stack the blocks.", to: "any", n: a < 2 ? 4 : 7, at: { spot: "rug", pose: "sit" }, set: ["blocks"], mood: "wonder", then: "laugh", noise: "knock" },
    { k: "tap", say: "And… crash!", to: "any", n: 1, mood: "laugh", noise: "bounce", gesture: "clap" }]),
  game("bubbles", "Bubbles outside", 1.1, 8, { active: 5 }, "Every last bubble has been popped.", (a) => [
    { k: "tap", say: "Pop the bubbles together.", to: "any", n: 8, at: { spot: "lawn", pose: a < 2 ? "toddle" : "stand" }, outfit: "out", set: ["bubbles"], mood: "laugh", noise: "pop", gesture: "jump" }]),
  game("book", "Read together", 0.3, 9, { learn: 6, kind: 1 }, "“Again!”", (a) => [
    { k: "tap", say: "Point at the pictures and turn the pages.", to: "any", n: 5, at: { spot: "rug", pose: a < 0.6 ? "tummy" : a < 3 ? "sit" : "book" }, set: ["book"], mood: "wonder", then: "smile", noise: "rustle" }], { love: 12 }),
  game("ball", "Ball in the garden", 1.6, 18, { active: 7 }, "Red cheeks and grass stains.", (a) => [
    { k: "tap", say: a < 5 ? "Roll the ball back and forth." : "Pass the ball. Tap when it comes to you.", to: "any", n: 8, at: { spot: "lawn", pose: a < 2 ? "toddle" : "stand" }, outfit: "out", set: ["ball"], mood: "laugh", noise: "bounce", gesture: "jump" }], { rest: -6, clean: -12 }),
  game("dance", "Kitchen disco", 2, 14, { active: 5, brave: 2 }, "Nobody was watching. It was glorious.", () => [
    { k: "tap", say: "Tap the beat, and dance like it.", to: "any", n: 10, at: { spot: "stand", pose: "stand" }, mood: "laugh", noise: "knock", gesture: "jump" }], { rest: -4 }),
  game("board", "Board game", 5, 13, { kind: 4, learn: 2 }, "Somebody won. Nobody turned the board over.", () => [
    { k: "tap", say: "Take turns: tap to roll the dice.", to: "any", n: 5, at: { spot: "rug", pose: "floor" }, set: ["blocks"], mood: "smile", then: "laugh", noise: "knock" }], { love: 10 }),
  game("guitar", "Make music", 8, 18, { learn: 4, brave: 3 }, "Three chords, one song.", () => [
    { k: "tap", say: "Tap to keep time while they play.", to: "any", n: 8, at: { spot: "chairside", pose: "chair" }, set: ["guitar"], mood: "smile", then: "proud", noise: "strum" }]),
  game("run", "Go for a run", 11, 18, { active: 8, sleep: 2 }, "Out of breath, and in a much better mood.", () => [
    { k: "tap", say: "Keep up! Sixty minutes of moving a day is the goal.", to: "any", n: 8, at: { spot: "lawn", pose: "stand" }, outfit: "out", mood: "smile", then: "laugh", noise: "bounce", gesture: "jump" }], { rest: -8, clean: -14 }),
  game("cook", "Bake something", 4, 18, { learn: 3, tidy: 2 }, "The kitchen looks like snow. The cake is good.", () => [
    { k: "tap", say: "Stir, crack, whisk. Tap to mix.", to: "any", n: 8, at: { spot: "meal", pose: "chair" }, set: ["bowl"], mood: "smile", then: "laugh", noise: "knock" }], { food: 10, love: 10 }),
];
export const gamesFor = (age: number) => GAMES.filter((g) => age >= g.from && age <= g.to);

// ---------------------------------------------------------------- doctor
export function doctor(k: Kid, r: () => number): Act {
  const a = ageOf(k);
  const baby = a < 1.1, sitting: { spot: SpotName; pose: PoseName } = { spot: "couch", pose: a < 0.6 ? "held" : "chair" };
  const listen: Step = { k: "drag", say: "The doctor warms the stethoscope and listens. Hold it on the chest.", prop: "stethoscope", to: "chest", secs: 5, at: sitting, outfit: "doctor", mood: "wonder", then: "calm", noise: "heart" };
  if (k.ill) {
    const i = k.ill, home = { spot: (a < 2.4 ? "nest" : "bed") as SpotName, pose: (a < 2.4 ? "held" : "back") as PoseName };
    const hot = i.kind === "fever" || i.kind === "ear" || i.kind === "cold";
    const temp = i.kind === "fever" ? "38.9" : i.kind === "ear" ? "38.4" : i.kind === "cold" ? "37.6" : "36.9";
    const must = needsDoctor(k);
    const steps: Step[] = i.seen ? [] : [
      { k: "drag", say: "Take the temperature first.", prop: "thermometer", to: "head", secs: 3, at: home, mood: "ill", noise: "beep", close: 0.78 },
      pick(`${temp} °C. ${WHAT[i.kind]}`, shuffle([
        { t: must ? "Go to the doctor" : "Rest, drinks and closeness", r: must ? (a < 0.26 ? "Yes, at once. A fever under three months is always one for the doctor." : "Yes. This one should be looked at.") : "Right. Most of these pass by themselves. See a doctor if it gets worse, or after two days.", ok: true },
        { t: must ? "Wait a few days" : "Ask for antibiotics", r: must ? "Not with this one. Better have it checked today." : "They don't help against viruses. Rest does.", ok: false },
        { t: hot ? "A cold bath" : "Send them out to play", r: hot ? "No cold baths. They make a child shiver and feel worse. Light clothes are enough." : "Not today. A sick body needs rest.", ok: false }], r), { mood: "ill" }),
      ...(must ? [listen, { k: "drag", say: "The right medicine, the exact dose from the doctor, slowly into the cheek.", prop: "syringe", to: "mouth", secs: 4, mood: "ill", then: "yuck" } as Step] : []),
    ];
    return {
      id: "care", title: must && !i.seen ? "Not well" : "Look after", end: must && !i.seen ? "doctored" : "cared", gives: { love: 24, food: 8 }, trust: 3, habits: { brave: 2 },
      done: "A little better already.",
      steps: [...steps,
        { k: "drag", say: "Small sips, often. Drinking matters most now.", prop: a < 0.6 ? "bottle" : "cup", to: "mouth", secs: 5, at: home, outfit: "night", mood: "ill", then: "suck", noise: "suck" },
        { k: "rock", say: "Stay close and stroke the forehead.", secs: 5, mood: "ill", then: "sleepy", noise: "hum" }],
    };
  }
  const c = CHECKS.find((c) => c.id === k.due);
  if (c) return {
    id: "check", title: c.name, end: "checked", gives: { love: 10 }, habits: { brave: 4 }, trust: 2, done: "All done, and growing just as it should.",
    steps: [
      { ...listen },
      ...(["c8y"].includes(c.id) ? [
        { k: "tap", say: "“Which way does the E point?” Tap along with the eye chart.", to: "any", n: 4, mood: "wonder", noise: "click", gesture: "point" } as Step,
      ] : c.at > 5 ? [
        pick(`The doctor asks how things are going. How do you help ${k.name} to talk?`, shuffle([
          { t: "Offer to wait outside for a bit", r: "Good. Teenagers often say more when they can speak for themselves.", ok: true, h: { brave: 4 } },
          { t: "Answer for them", r: "“I can talk, you know.” Let them try first.", ok: false },
          { t: "List everything they do wrong", r: "Now nobody wants to say anything. Start again.", ok: false }], r), { mood: "calm" }),
        { k: "watch", say: "Sleep, food, mood, school: all of it belongs to health.", secs: 5, mood: "talk" } as Step,
      ] : [
        pick("Next is the vaccine. It protects against dangerous illnesses. How do you help?", shuffle([
          { t: baby ? "Hold close and sing" : "Hold hands and tell the truth: a quick pinch", r: "It helps a lot. Honest and close.", ok: true, h: { brave: 3 } },
          { t: "“It won't hurt at all”", r: "It does pinch for a moment. Being honest keeps the trust.", ok: false },
          { t: "Leave the room", r: "Stay. Your voice and hands are the best comfort there is.", ok: false }], r), { mood: "fuss" }),
        { k: "watch", say: "The nurse is quick. One, two, three… done.", secs: 3, mood: a < 6 ? "cry" : "yuck" } as Step,
        { k: "rock", say: "Cuddle it better. A sore arm or a bit of fever today is normal.", secs: 5, mood: "sad", then: a < 0.12 ? "calm" : "smile", noise: "hum" } as Step,
      ]),
    ],
  };
  return {
    id: "well", title: "How are we growing?", gives: { love: 4 }, trust: 0.5, done: "Healthy. Nothing to worry about.",
    steps: [listen],
  };
}
const WHAT: Record<string, string> = {
  cold: "A runny nose and a cough. What helps?",
  fever: "That's a fever: 38 or more. What now?",
  ear: "Pulling at one ear and crying. What now?",
  tummy: "Everything comes back up. What helps?",
  teeth: "Red cheeks, dribble, and fists in the mouth: teeth. What helps?",
  rash: "Itchy spots on the tummy and the back. What now?",
  headache: "“My head hurts.” It was a long day in front of a screen. What helps?",
};

export function actFor(n: Need, k: Kid, r: () => number = Math.random): Act | null {
  if (n === "food") return feed(k, r);
  if (n === "rest") return sleep(k, r);
  if (n === "extra") return extra(k, r);
  if (n === "clean") return clean(k, r);
  if (n === "love") return love(k, r);
  return null; // play is chosen from a list
}

/** The first times, each of them once. */
export interface Milestone { id: string; at: number; text: string; note: string; act: { spot: SpotName; pose: PoseName; mood: Mood; gesture?: "wave" | "clap" | "jump" | "stretch" | "point"; set?: SetName[] } }
const m = (id: string, at: number, text: string, note: string, spot: SpotName, pose: PoseName, mood: Mood, gesture?: Milestone["act"]["gesture"], set?: SetName[]): Milestone => ({ id, at, text, note, act: { spot, pose, mood, gesture, set } });
export const MILESTONES: Milestone[] = [
  m("home", 0.02, "Home for the first time", "Newborns sleep 14 to 17 hours a day, in short bits. So rest when you can.", "nest", "held", "calm", "stretch"),
  m("smile", 0.11, "The first real smile", "Most babies start to smile back at about two months.", "nest", "held", "smile"),
  m("head", 0.34, "Head held high", "By about four months most babies hold their head steady.", "rug", "tummy", "smile"),
  m("laugh", 0.42, "The first big laugh", "It's the best sound there is. Do whatever caused it again.", "nest", "held", "laugh"),
  m("sit", 0.6, "Sitting up", "Around six to nine months babies sit, first leaning on their hands.", "rug", "sit", "smile"),
  m("crawl", 0.72, "On the move", "Now is the time for stair gates and for moving small things out of reach.", "rug", "crawl", "laugh"),
  m("wave", 0.85, "Bye-bye", "Waving, pointing and babbling are the start of talking.", "rug", "sit", "laugh", "wave"),
  m("one", 1, "One year old", "One year ago this was a tiny sleeping bundle.", "rug", "sit", "laugh", "clap"),
  m("steps", 1.15, "The first steps", "Most children walk between nine and eighteen months. All of that is normal.", "stand", "toddle", "laugh"),
  m("words", 1.5, "“Ball!”", "At eighteen months most toddlers have a few words. Talk about everything you do.", "stand", "toddle", "talk", "point"),
  m("two", 2, "“More bubbles!”", "Two words together: a sentence, nearly.", "lawn", "stand", "laugh", "jump", ["bubbles"]),
  m("three", 3, "“Why?”", "Three years old. The answer will be followed by another why.", "stand", "stand", "wonder", "point"),
  m("friend", 4, "A best friend", "At four, playing together really begins.", "lawn", "stand", "laugh", "wave", ["ball"]),
  m("school", 5, "A big school bag", "Five years old, and ready to go.", "stand", "stand", "proud", undefined, ["backpack"]),
  m("read", 6.5, "Reading alone", "It started with all those picture books.", "rug", "book", "wonder", undefined, ["book"]),
  m("bike", 7.5, "Riding a bike", "You let go of the saddle, and it kept going. Always with a helmet.", "lawn", "cheer", "laugh", "jump"),
  m("ten", 10, "Ten years old", "Two numbers now, and quite a few opinions.", "stand", "cheer", "laugh"),
  m("tall", 12, "High school", "Longer legs, new school, a door that is sometimes closed.", "stand", "stand", "calm", undefined, ["backpack"]),
  m("song", 13.5, "A song of their own", "You were asked to listen. That's an honour.", "chairside", "chair", "smile", undefined, ["guitar"]),
  m("sixteen", 16, "Sixteen", "Nearly as tall as you, and still raiding the fridge.", "lawn", "stand", "smile", "wave"),
  m("grown", 18, "Eighteen", "All grown up.", "lawn", "stand", "proud", "wave"),
];
