import type { Mood } from "../world/actor";
import type { Scene } from "./scene";
import type { Stage } from "./game";

/** What the game needs from its picture. */
export type Show = Stage & Pick<Scene, "finger" | "on" | "auto" | "voice" | "photo" | "update">;

const LOOKS: Record<Mood, string> = {
  calm: "is calm", smile: "is smiling", laugh: "is laughing", fuss: "is fussing", cry: "is crying", sad: "looks sad", angry: "is cross", sleepy: "is sleepy", sleep: "is asleep",
  wonder: "looks around with wide eyes", suck: "is drinking", eat: "is eating", talk: "is talking", proud: "looks proud", ill: "feels unwell", yuck: "pulls a face", bored: "is bored",
};

/** Stands in for the 3D picture on devices that can't draw it: the same game, told in words. */
export class Flat implements Show {
  finger: { x: number; y: number } | null = null;
  on = false;
  auto = false;
  voice = () => 0;
  photo = null;
  looks = LOOKS.calm;
  constructor(private tell: () => void) {}
  body() {}
  go() {}
  has() { return true; }
  feel(m: Mood) { if (LOOKS[m] !== this.looks) { this.looks = LOOKS[m]; this.tell(); } }
  light() {} near() {} sets() {} poke() {} tool() {} fill() {} gesture() {} marks() {} walk() {}
  snap() { return undefined; }
  update() { this.on = !!this.finger; }
}
