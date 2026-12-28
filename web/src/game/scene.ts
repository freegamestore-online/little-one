import * as THREE from "three";
import type { Mood } from "../world/actor";
import type { Look } from "../world/child";
import { mat } from "../world/mats";
import { ball } from "../world/build";
import type { PoseName } from "../world/poses";
import type { SpotName } from "../world/house";
import * as things from "../world/things";
import { hairOf, wear, type Outfit } from "../world/wear";
import type { World } from "../world/world";
import type { Drag, PropName, SetName } from "./acts";
import { roomOf } from "./ages";
import { able } from "./flat";
import type { Stage } from "./game";
import { ageOf, rng, type Kid } from "./sim";

export const SKINS = [0.1, 0.24, 0.4, 0.56, 0.72, 0.9];
export const EYES: [string, string][] = [["#5b7f98", "#9a8a5e"], ["#5f7f58", "#a08a4e"], ["#7d5a34", "#a57a42"], ["#4a2c18", "#6d4526"], ["#2c1a10", "#43291a"]];
export const HAIRS = ["#d9b778", "#9a6a3c", "#a24a22", "#5a3b26", "#3a2618", "#17110d"];

/** A child's looks, the same at every age. */
export function lookOf(k: Kid): Look {
  const r = rng(k.seed ^ 0x51f3), a = ageOf(k), dark = SKINS[k.skin]!;
  const african = Math.max(0, (dark - 0.45) * 1.9), asian = k.eyes >= 3 && k.hairColor >= 4 && dark < 0.5 ? 0.75 : 0;
  const n = (s: number) => (r() + r() - 1) * s;
  const [i1, i2] = EYES[k.eyes]!;
  // most fair babies are born with slate-coloured eyes that turn within the year
  const t = k.eyes < 3 ? Math.min(1, Math.max(0, (a - 0.35) / 0.6)) : 1;
  const mix = (x: string, y: string) => "#" + new THREE.Color(x).lerp(new THREE.Color(y), t).getHexString();
  return {
    genes: { male: k.who === "girl" ? 0 : k.who === "boy" ? 1 : 0.5, african, asian, caucasian: Math.max(0.05, 1 - african - asian), face: { noseNarrow: n(0.35), noseUp: n(0.3), mouthSmall: n(0.25), chinNarrow: n(0.3), cheekVol: n(0.25), eyeBig: n(0.18), upperFull: n(0.25), earWingDn: n(0.3) } },
    melanin: dark, iris: mix("#39424f", i1), iris2: mix("#5f6a75", i2), hair: HAIRS[k.hairColor]!,
  };
}
const ACCENTS = ["#8fb0b8", "#b8a27e", "#9aae98", "#a58fb0", "#c39080"];
export const accentOf = (k: Kid) => ACCENTS[k.seed % ACCENTS.length]!;

interface Tool { o: THREE.Object3D; tip: THREE.Vector3; along: THREE.Vector3; milk?: THREE.Object3D; food?: THREE.Object3D }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);

/** The 3D picture of the game: puts things in hands, and tells when the finger is in the right place. */
export class Scene implements Stage {
  private held: Tool | null = null;
  private to: Drag["to"] | null = null;
  private at = V(0, 0, 0);
  private quat = new THREE.Quaternion();
  private set: { name: SetName; o: THREE.Object3D; items: THREE.Object3D[] }[] = [];
  private t = 0;
  private place: { spot: SpotName; pose: PoseName } | null = null;
  finger: { x: number; y: number } | null = null;
  /** The finger brings the thing to where it should be. */
  on = false;
  /** Lets the thing find its own way there. */
  auto = false;
  voice: () => number = () => 0;

  constructor(public w: World) {}

  private age = 1;
  body(k: Kid, o: Outfit) {
    const a = (this.age = ageOf(k));
    const p = this.place ?? { spot: "nest" as SpotName, pose: "held" as PoseName };
    const room = roomOf(a);
    const spot: SpotName = room === "baby" ? (["bed", "desk", "chairside", "meal"].includes(p.spot) ? "nest" : p.spot) : ["cot", "table", "nest", "high"].includes(p.spot) ? "stand" : p.spot;
    const pose: PoseName = spot === p.spot ? p.pose : spot === "nest" ? "held" : "stand";
    this.w.setChild(a, lookOf(k), wear(a, o, k.taste), hairOf(a, k.taste.hair), room, accentOf(k), spot, pose);
    this.place = { spot, pose };
    this.marks(k);
  }
  has(s: SpotName) { return this.w.has(s); }
  go(s: SpotName, pose: PoseName, now = true) {
    const spot = this.w.has(s) ? s : this.w.has("stand") ? "stand" : "nest";
    if (spot === "bed" && pose === "back") pose = "abed";
    this.place = { spot, pose };
    this.set = [];
    this.w.go(spot, pose, now);
    this.cover();
  }
  feel(m: Mood, energy: number) { this.w.mood(able(m, this.age), energy); }
  light(hour: number, dim: number) { this.w.hour = hour % 24; this.w.dim += (dim - this.w.dim) * (Math.abs(dim - this.w.dim) > 0.3 ? 1 : 0.4); }
  near(k: number) { this.w.close = k; }
  walk(on: boolean) { if (this.w.actor) this.w.actor.walk = on ? 1 : 0; }
  gesture(g: Parameters<Stage["gesture"]>[0], len = 2) { this.w.actor?.gesture(g, len); }

  marks(k: Kid) {
    const c = this.w.actor?.child;
    if (!c) return;
    const m = this.w.actor!.mood;
    const u: Record<string, number> = {
      uDirt: ageOf(k) < 0.6 ? k.dirt * 0.25 : k.dirt * 0.62,
      uSpots: k.ill?.kind === "rash" ? 0.75 : k.spots,
      uFlush: k.ill?.kind === "fever" ? 0.65 : k.ill?.kind === "teeth" ? 0.45 : m === "cry" ? 0.6 : m === "laugh" ? 0.15 : 0,
      uPale: k.ill && k.ill.kind !== "fever" ? 0.5 : k.needs.rest < 12 ? 0.3 : 0,
      uTears: m === "cry" ? 1 : 0,
      uWet: this.place?.spot === "tub" ? 0.5 : 0,
    };
    for (const n in u) if (c.skinU[n]) c.skinU[n]!.value = u[n]!;
  }

  // ---------------------------------------------------------------- things in the scene
  sets(names: SetName[], n: number, detail = "pasta", full = 7) {
    this.counting = n === 0;
    this.full = full;
    this.fell = 0;
    for (const s of this.set) s.o.removeFromParent();
    this.set = [];
    const H = this.w.actor!.child.size.height, spot = this.place!.spot, r = this.w.room;
    const add = (name: SetName, o: THREE.Object3D, items: THREE.Object3D[] = []) => { this.w.props.add(o); this.set.push({ name, o, items }); };
    const root = this.w.actor!.root;
    const near = (x: number, y: number, z: number) => root.localToWorld(V(x, y, z));
    for (const name of names) {
      if (name === "blocks") {
        const g = new THREE.Group(), c = ["#d3705a", "#e7b96a", "#7fa6ad", "#9aae98", "#8c7aa8", "#c98f72", "#6f97ad", "#d9a35b", "#7f9a6b"];
        const s = spot === "rug" ? 0.052 : 0.04;
        const items = c.map((col, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), mat("wood", col)); b.castShadow = b.receiveShadow = true; b.position.set(0.006 * Math.sin(i * 7), s * (i + 0.5), 0.006 * Math.cos(i * 5)); b.rotation.y = i * 0.7; b.visible = i < n; g.add(b); return b; });
        g.position.copy(near(-H * 0.3, 0, H * 0.4));
        g.position.y = r.spots[spot]!.at[1];
        add(name, g, items);
      } else if (name === "bubbles") {
        const g = new THREE.Group();
        const m = new THREE.MeshPhysicalMaterial({ color: "#e8f4ff", transparent: true, opacity: 0.32, roughness: 0.02, iridescence: 1, iridescenceIOR: 1.4, specularIntensity: 1, depthWrite: false });
        const items = Array.from({ length: 14 }, (_, i) => { const b = ball(0.018 + 0.02 * ((i * 37) % 10) / 10, m, [0, 0, 0], [1, 1, 1], 18); b.castShadow = false; b.userData.p = i * 1.7; g.add(b); return b; });
        g.position.copy(near(0, H * 0.6, H * 0.35));
        add(name, g, items);
      } else if (name === "ball") {
        const b = ball(0.075, mat("gloss", "#d3705a", { rough: 0.4, pattern: "col = mix( col, uB, step( .5, fract( atan( p.x, p.z ) * .955 ) ) );", color2: "#f2ead9" }), [0, 0, 0]);
        b.position.copy(near(0.1, 0.075, H * 0.55));
        add(name, b);
      } else if (name === "plate" || name === "bowl") {
        const o = name === "plate" ? things.plate((["pasta", "veg", "toast", "salad", "treat"].includes(detail) ? detail : "pasta") as "pasta") : things.bowl("#7fa6ad", "#d98b3a");
        if (spot === "high") o.position.set(0.05, 0.7, 0.13);
        else if (spot === "meal") o.position.set(0.05, 0.728, 0.12);
        else o.position.copy(near(0, 0, H * 0.4));
        add(name, o);
        if (spot === "meal" && name === "plate") { const f = things.cup("#7fa6ad"); f.position.set(0.25, 0.728, 0.1); add(name, f); }
      } else if (name === "book") {
        const o = things.book(), a = this.w.actor!.child.age;
        if (spot === "chairside") { o.scale.setScalar(1.3); this.hold(o, V(0, 0, 0.01)); add(name, o); o.userData.held = 1; }
        else if (this.place!.pose === "book") { o.scale.setScalar(1.15); o.userData.held = 1; add(name, o); }
        else { o.position.copy(near(0, a < 0.6 ? 0.02 : 0.03, H * (this.place!.pose === "tummy" ? 0.62 : 0.52))); o.rotation.set(-1.15, root.rotation.y, 0); add(name, o); }
      } else if (name === "phone" || name === "guitar" || name === "laptop") {
        const o = name === "phone" ? things.phone().group : name === "guitar" ? things.guitar() : things.laptop();
        o.userData.held = 1;
        if (name === "guitar") {
          o.scale.setScalar(0.62 + 0.24 * Math.min(1, H / 1.7));
          if (this.place!.pose === "chair") { this.place!.pose = "guitar"; this.w.go(this.place!.spot, "guitar", true); }
        }
        if (name === "laptop") { o.userData.held = 0; o.position.copy(near(0, 0, H * 0.3)); }
        add(name, o);
      } else if (name === "backpack") {
        const o = things.backpack("#c98f72");
        o.position.copy(near(H * 0.32, 0, 0.05)); o.rotation.y = -0.4;
        add(name, o);
      } else if (name === "mobile") continue;
      else if (name === "peek") {
        const o = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.25, 24, 24), mat("cloth", "#e9c98f", { side: THREE.DoubleSide, pattern: "vec2 q = abs( fract( p.xy * 16. ) - .5 ); col = mix( col, uB, step( length( q ), .2 ) );", color2: "#fbf3e2" }));
        const a = o.geometry.attributes.position!;
        for (let i = 0; i < a.count; i++) a.setZ(i, 0.008 * Math.sin(a.getX(i) * 40) + 0.006 * Math.sin(a.getY(i) * 23 + a.getX(i) * 14));
        o.geometry.computeVertexNormals();
        o.castShadow = true;
        add(name, o);
      } else if (name === "towel") this.cover();
    }
    this.fill(0);
  }
  /** A towel over the middle, for changes. It lies on the legs and moves with them. */
  private towel: THREE.Mesh | null = null;
  private cover() {
    this.w.covers.clear();
    this.towel = null;
    const spot = this.place?.spot, H = this.w.actor!.child.size.height, quilt = this.w.room.named.quilt as THREE.Mesh | undefined;
    if (quilt) quilt.visible = spot !== "bed";
    if (spot !== "table" && spot !== "bed") return;
    const bed = spot === "bed";
    const g = new THREE.PlaneGeometry(bed ? 1.1 : H * 0.84, bed ? 1.3 : H * 0.6, 56, 40).rotateX(-Math.PI / 2);
    const o = new THREE.Mesh(g, bed ? quilt!.material : mat("rug", "#dfe9e6", { side: THREE.DoubleSide }));
    o.castShadow = o.receiveShadow = true;
    this.towel = o;
    this.w.covers.add(o);
    this.drape(1);
  }
  private drape(k: number) {
    const o = this.towel!, c = this.w.actor!.child, H = c.size.height, base = this.w.actor!.root.position.y;
    const bed = this.place!.spot === "bed";
    const p = (n: string) => c.bones[n]!.getWorldPosition(V(0, 0, 0));
    const hip = p("pelvis");
    const balls: [number, number, number, number][] = [];
    const along = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => { for (let i = 0; i <= 6; i++) { const u = i / 6; balls.push([a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u, H * (r0 + (r1 - r0) * u)]); } };
    balls.push([hip.x, hip.y, hip.z, H * 0.13]);
    for (const s of ["l", "r"]) { along(p(`thigh_${s}`), p(`calf_${s}`), 0.105, 0.085); along(p(`calf_${s}`), p(`foot_${s}`), 0.09, 0.085); const f = p(`foot_${s}`); balls.push([f.x, f.y, f.z + H * 0.03, H * 0.09]); }
    if (bed) along(hip, p("spine_02"), 0.1, 0.095);
    // a hand at work underneath
    if (this.to === "hips" && this.on) balls.push([this.at.x, Math.max(this.at.y, hip.y + H * 0.1), this.at.z, H * 0.085]);
    const thick = bed ? 0.035 : 0;
    o.position.set(bed ? this.w.room.spots.bed!.at[0] : hip.x, bed ? this.w.room.spots.bed!.at[1] - 0.01 : base, bed ? Math.max(p("spine_02").z + H * 0.02, hip.z - H * 0.2) + 0.65 : hip.z + H * 0.13);
    const floor = o.position.y;
    const a = o.geometry.attributes.position!, nx = 57;
    const y = new Float32Array(a.count);
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i) + o.position.x, z = a.getZ(i) + o.position.z;
      // over the side of the mattress it falls down
      let top = bed ? 0.03 - 0.3 * Math.max(0, Math.abs(a.getX(i)) - 0.47) / 0.08 : 0.004;
      for (const [bx, by, bz, r] of balls) { const d2 = (x - bx) ** 2 + (z - bz) ** 2, R = r * 1.55; if (d2 < R * R) top = Math.max(top, by - floor + thick + r * (1.18 - 1.2 * (d2 / (R * R)) ** 1.4)); }
      y[i] = top;
    }
    // cloth hangs between what holds it up
    for (let n = 0; n < 14; n++) for (let i = 0; i < a.count; i++) { const m = i % nx; if (!m || m === nx - 1 || i < nx || i >= a.count - nx) continue; y[i] = Math.max(y[i]!, (y[i - 1]! + y[i + 1]! + y[i - nx]! + y[i + nx]!) / 4 - 0.0006); }
    for (let i = 0; i < a.count; i++) { const X = a.getX(i) / H, Z = a.getZ(i) / H; const w = y[i]! + (bed ? 0.004 : H * 0.0022) * (Math.sin(X * 46 + 3 * Math.sin(Z * 17)) + Math.sin(Z * 38 + X * 9)); a.setY(i, a.getY(i) + (w - a.getY(i)) * k); }
    a.needsUpdate = true;
    o.geometry.computeVertexNormals();
  }
  /** Where both hands meet, for things that are held. */
  private hold(o: THREE.Object3D, off: THREE.Vector3) {
    const b = this.w.actor!.child.bones;
    const l = b.hand_l!.getWorldPosition(V(0, 0, 0)), r = b.hand_r!.getWorldPosition(V(0, 0, 0));
    o.position.copy(l).add(r).multiplyScalar(0.5).add(off);
  }

  fill(k: number) {
    if (this.held?.milk) this.held.milk.scale.y = Math.max(0.05, 1 - k * 0.92);
    for (const s of this.set) {
      if (s.name === "blocks" && this.counting && !this.fell) s.items.forEach((b, i) => (b.visible ||= i < Math.round(k * this.full)));
      if (s.name === "bubbles") s.items.forEach((b, i) => { if (i / s.items.length < k) b.visible = false; });
    }
  }
  private counting = false;
  private full = 7; // blocks in a finished tower
  private fell = 0;

  // ---------------------------------------------------------------- the thing in the hand
  tool(p: PropName | null, to: Drag["to"] | null) {
    this.held?.o.removeFromParent();
    this.held = null;
    this.to = to;
    this.on = false;
    if (!p) { this.auto = false; return; }
    const T = (o: THREE.Object3D, tip: THREE.Vector3, along: THREE.Vector3, more: Partial<Tool> = {}): Tool => ({ o, tip, along, ...more });
    const age = this.w.actor!.child.age;
    const make: Record<PropName, () => Tool> = {
      bottle: () => { const b = things.bottle(); return T(b.group, V(0, 0.161, 0), Y, { milk: b.milk }); },
      spoon: () => { const s = things.spoon(); return T(s.group, V(0, 0.006, -0.012), V(0, 0, -1), { food: s.food }); },
      fork: () => { const s = things.spoon("#c2c6c9"); return T(s.group, V(0, 0.006, -0.012), V(0, 0, -1), { food: s.food }); },
      cup: () => T(things.cup(age < 1.2 ? "#7fa6ad" : "#c98f72"), V(0, 0.07, -0.028), V(0, 0.62, -0.78)),
      sponge: () => T(things.sponge(), V(0, -0.012, 0), V(0, -1, 0)),
      wipe: () => { const c = cloth("#fdfdfb", 0.11); return T(c, V(0, 0, 0), V(0, -1, 0)); },
      cloth: () => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 28, 18).scale(1, 0.32, 0.8), mat("rug", "#e9c98f")); c.castShadow = true; return T(c, V(0, -0.012, 0), V(0, -1, 0)); },
      cream: () => T(things.tubeOf("#e7b96a"), V(0, -0.005, 0), V(0, -1, 0)),
      brush: () => T(things.brush("#6f97a8"), V(0, 0.127, 0.012), V(0, 0.55, 0.83)),
      syringe: () => T(things.syringe(), V(0, -0.038, 0), V(0, -1, 0)),
      thermometer: () => T(things.thermometer(), V(0, -0.026, 0), V(0, -1, 0)),
      stethoscope: () => T(turned(things.stethoscope()), V(0, 0, -0.006), V(0, 0, -1)),
      rattle: () => T(things.rattle(), V(0, 0.09, 0), V(0, 0, -1)),
      dummy: () => T(things.dummy(), V(0, 0, -0.016), V(0, 0, -1)),
      teddy: () => T(things.teddy(), V(0, 0.1, 0), V(0, 0, -1)),
      book: () => T(things.book(), V(0, 0, 0), V(0, 0, -1)),
    };
    this.held = make[p]();
    this.scale();
    this.w.props.add(this.held.o);
    this.finger = null;
    this.at.copy(this.w.under(0.78, 1 - this.w.clear.bottom - 0.16, this.target()));
    this.aimTool(1);
  }
  private scale() {
    // things for the big are bigger than things for the small
    const H = this.w.actor!.child.size.height;
    this.held!.o.scale.setScalar(H < 0.8 ? 1 : Math.min(1.35, 1 + (H - 0.8) * 0.4));
  }
  private target(out = V(0, 0, 0)): THREE.Vector3 {
    const w = this.w, c = w.actor!.child, H = c.size.height, to = this.to;
    if (to === "mouth") return w.mouth(out);
    if (to === "head") return w.spotOf("head", out);
    if (to === "chest") { const b = c.bones.spine_03!; return out.set(0, H * 0.035, H * 0.105).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion())).add(b.getWorldPosition(V(0, 0, 0))); }
    if (to === "hips") { const b = c.bones.pelvis!.getWorldPosition(out); b.y += H * 0.11; b.z += H * 0.12; return b; }
    if (to === "view") return w.mouth(out).addScaledVector(w.facing(), H * 0.34).add(V(H * 0.13 * Math.sin(this.t * 0.8), H * 0.05 * Math.sin(this.t * 1.1), 0));
    return w.spotOf("belly", out);
  }
  /** Turns the thing so that its tip points the right way. */
  private aimTool(k: number) {
    const h = this.held!;
    const w = this.w, face = w.facing(), cam = w.camera.position.clone().sub(this.at).normalize();
    const dir = V(0, 0, 0);
    const cr = V(1, 0, 0).applyQuaternion(w.camera.quaternion), cu = V(0, 1, 0).applyQuaternion(w.camera.quaternion);
    if (this.to === "mouth") dir.copy(face).multiplyScalar(-0.55).addScaledVector(cu, h.milk ? 0.62 : 0.3).addScaledVector(cr, -0.55).addScaledVector(cam, -0.15);
    else if (this.to === "head") dir.copy(cam).multiplyScalar(-0.5).addScaledVector(cr, -0.7).addScaledVector(cu, 0.2);
    else if (this.to === "view" || this.to === "chest") dir.copy(cam).negate();
    else dir.copy(cam).negate().add(V(0, -0.35, 0));
    dir.normalize();
    // a stable frame: the tip along dir, the rest leaning toward the lower right of the screen
    const right = V(1, 0, 0).applyQuaternion(w.camera.quaternion);
    const from = new THREE.Matrix4(), to = new THREE.Matrix4();
    const basis = (a: THREE.Vector3, s: THREE.Vector3, m: THREE.Matrix4) => { const x = a.clone().normalize(), z = x.clone().cross(s).normalize(), y = z.clone().cross(x); return m.makeBasis(x, y, z); };
    basis(h.along, Math.abs(h.along.x) > 0.8 ? Y : V(1, 0, 0), from);
    basis(dir, right.clone().addScaledVector(V(0, 1, 0), this.to === "mouth" ? 0.35 : 0), to);
    const q = new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.transpose()));
    if (k >= 1) this.quat.copy(q); else this.quat.slerp(q, k);
    h.o.quaternion.copy(this.quat);
    h.o.position.copy(this.at).sub(h.tip.clone().multiplyScalar(h.o.scale.x).applyQuaternion(this.quat));
  }

  /** Each frame. Says how much the finger moved the thing, and whether it is in place. */
  update(dt: number) {
    this.t += dt;
    const w = this.w, a = w.actor;
    if (!a) return;
    a.voice = this.voice();
    if (this.held && this.to) {
      const goal = this.target();
      const want = goal.clone();
      if (this.auto) {
        const rub = ["body", "hips"].includes(this.to), H = a.child.size.height;
        if (rub) want.add(V(Math.sin(this.t * 3) * H * 0.07, 0, Math.cos(this.t * 2.1) * H * 0.1));
        this.on = true;
      } else if (this.finger) {
        const p = w.screen(goal), dx = (this.finger.x - p.x) * w.camera.aspect, dy = this.finger.y - p.y;
        const H = a.child.size.height;
        const g2 = goal.clone().add(V(0, H, 0).applyQuaternion(w.camera.quaternion)), u = w.screen(g2);
        const unit = Math.max(0.02, Math.hypot((u.x - p.x) * w.camera.aspect, u.y - p.y));
        const d = Math.hypot(dx, dy) / unit;
        const reach = this.to === "body" ? 0.42 : this.to === "view" ? 0.3 : this.to === "hips" ? 0.2 : this.to === "chest" ? 0.15 : 0.15;
        this.on = d < reach;
        const free = this.to === "body" || this.to === "hips" || this.to === "view" || this.to === "chest";
        if (!this.on || free) w.under(this.finger.x, this.finger.y, goal, want);
        if (this.on && this.to === "body") want.y = Math.max(want.y, goal.y);
      } else {
        this.on = false;
        w.under((1 - w.clear.right) * 0.78, 1 - w.clear.bottom - 0.16, goal, want);
        want.y += Math.sin(this.t * 2) * 0.004;
      }
      const back = this.to === "mouth" && !this.on ? a.child.size.height * 0.06 : 0;
      want.addScaledVector(w.facing(), back);
      const k = 1 - Math.exp(-dt * 13);
      this.at.lerp(want, k);
      this.aimTool(k);
      if (this.held.food) this.held.food.visible = !(this.on && Math.sin(this.t * 3.2) > 0.2);
      if (this.held.o.children.length > 2 && this.to === "view" && this.on) this.held.o.rotateZ(0.25 * Math.sin(this.t * 16));
    }
    const eyes = w.camera.position;
    const asleep = a.mood === "sleep";
    a.look = asleep ? null : this.to === "view" && this.held ? this.at.clone() : this.gaze ? eyes : null;
    if ((this.gazeAt -= dt) < 0) { this.gaze = !this.gaze || a.child.age < 0.3; this.gazeAt = this.gaze ? 3 + Math.random() * 5 : 1 + Math.random() * 2.4; }
    this.animate(dt);
  }
  private gaze = true;
  private gazeAt = 4;

  private animate(dt: number) {
    if (this.towel) this.drape(Math.min(1, dt * 9));
    if (this.held && this.to === "hips") this.held.o.visible = !(this.on && this.towel);
    const w = this.w, H = w.actor!.child.size.height, t = this.t;
    if (this.fell) this.fell += dt * 2.4;
    for (const s of this.set) {
      if (s.name === "bubbles") s.items.forEach((b, i) => { const p = b.userData.p as number, u = ((t * 0.12 + i * 0.137) % 1); b.position.set(Math.sin(p * 3 + t * 0.5) * H * 0.42, (u - 0.45) * H * 1.1, Math.cos(p * 5 + t * 0.4) * H * 0.18); });
      if (s.name === "ball") { const u = (t * 0.55) % 1; const base = w.actor!.root.localToWorld(V(0.05, 0, H * (0.32 + 0.5 * (u < 0.5 ? u * 2 : 2 - u * 2)))); s.o.position.copy(base); s.o.position.y += 0.075 + Math.abs(Math.sin(u * Math.PI * 2)) * H * 0.12; s.o.rotation.x += dt * 5 * (u < 0.5 ? 1 : -1); }
      if (s.name === "blocks" && this.fell) s.items.forEach((b, i) => { const u = Math.min(1, this.fell), y0 = 0.052 * (i + 0.5); b.position.x = Math.sin(i * 7) * 0.13 * u; b.position.z = Math.cos(i * 5) * 0.1 * u; b.position.y = Math.max(0.026, y0 - y0 * u * u * 1.2); b.rotation.set(u * (i % 4) * 1.57, i * 0.7 + u, u * (i % 3) * 1.57); });
      if (s.name === "peek") { const open = this.peeking > 0; this.peeking = Math.max(0, this.peeking - dt); const m = w.mouth().addScaledVector(w.facing(), H * 0.16).add(V(0, H * 0.02, 0)); if (open) m.y -= H * 0.42; s.o.position.lerp(m, 1 - Math.exp(-dt * 12)); s.o.quaternion.copy(w.camera.quaternion); }
      if (s.o.userData.held) {
        const face = w.facing(), root = w.actor!.root;
        this.hold(s.o, V(0, 0, 0));
        if (s.name === "guitar") { s.o.position.copy(root.localToWorld(V(-H * 0.13, H * 0.118, H * 0.085))); s.o.rotation.set(-0.12, root.rotation.y, -1.18, "YXZ"); }
        else {
          s.o.position.addScaledVector(face, s.name === "phone" ? 0.012 : 0.02).add(V(0, H * 0.012, 0));
          const eye = w.spotOf("head");
          s.o.lookAt(eye);
          if (s.name === "phone") s.o.rotateZ(Math.PI / 2); // sideways, in both hands
        }
      }
    }
  }
  private peeking = 0;
  /** A tap made something happen in the scene. */
  poke(crash = false) { this.peeking = 0.7; if (crash) this.fell = 0.001; }

  photo: (() => string | undefined) | null = null;
  snap() { return this.photo?.(); }
}

function cloth(c: string, s: number) {
  const g = new THREE.PlaneGeometry(s, s * 0.8, 14, 12).rotateX(-Math.PI / 2), a = g.attributes.position!;
  for (let i = 0; i < a.count; i++) a.setY(i, 0.006 * Math.sin(a.getX(i) * 90) * Math.cos(a.getZ(i) * 70) + 0.008 * Math.hypot(a.getX(i), a.getZ(i)) / s);
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, mat("cloth", c, { side: THREE.DoubleSide }));
  o.castShadow = true;
  return o;
}

/** The tube hangs down to the right, away from the face. */
function turned(o: THREE.Object3D) { const g = new THREE.Group(); o.rotation.z = -2.2; g.add(o); return g; }
