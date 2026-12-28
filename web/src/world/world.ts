import * as THREE from "three";
import { Actor, type Mood } from "./actor";
import { Child, type Kit, type Look } from "./child";
import type { Cut } from "./cloth";
import type { Cut2 } from "./hair";
import { bathroom, bedroom, clinic, garden, kitchen, type Place, type Room, type Spot, type SpotName, type Stage } from "./house";
import { BODY, FELT as BALLS } from "./mats";
import { cradle } from "./nest";
import type { PoseName } from "./poses";

const PLACE: Record<SpotName, Place> = { cot: "bedroom", table: "bedroom", rug: "bedroom", nest: "bedroom", stand: "bedroom", bed: "bedroom", desk: "bedroom", chairside: "bedroom", high: "kitchen", meal: "kitchen", tub: "bathroom", basin: "bathroom", lawn: "garden", swing: "garden", lap: "bedroom", exam: "clinic", couch: "clinic" };
const FELT = ["head", "neck_01", "spine_03", "spine_01", "pelvis", "hand_l", "hand_r", "lowerarm_l", "lowerarm_r", "calf_l", "calf_r", "foot_l", "foot_r", "thigh_l", "thigh_r"] as const;
const GIRTH = [0.115, 0.05, 0.085, 0.08, 0.085, 0.024, 0.024, 0.024, 0.024, 0.03, 0.03, 0.026, 0.026, 0.045, 0.045];

export type Part = "head" | "mouth" | "belly" | "handL" | "handR" | "footL" | "footR" | "none";

/** The light coming in, by hour. */
function light(hour: number) {
  const day = THREE.MathUtils.smoothstep(hour, 5.6, 7.6) * (1 - THREE.MathUtils.smoothstep(hour, 17.6, 19.6));
  const low = Math.max(0, 1 - Math.abs(hour - 6.9) / 1.4, 1 - Math.abs(hour - 18.1) / 1.5);
  return { day, warm: Math.min(1, low) * Math.max(day, 0.15) };
}

/** The whole scene: one room at a time, one child, and the light. Knows nothing about the game. */
export class World {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(26, 1, 0.03, 40);
  actor?: Actor;
  place?: Place;
  spot: SpotName = "cot";
  room!: Room;
  /** Extra things in view: a bottle, a sponge. Emptied when the scene changes. */
  props = new THREE.Group();
  covers = new THREE.Group();
  hour = 10;
  dim = 0; // 1 is lights off for sleep
  orbit = { x: 0, y: 0, zoom: 1 };
  /** The part of the screen left free by the controls: from the top and the bottom, 0..1. */
  clear = { top: 0.1, bottom: 0.3, left: 0, right: 0 };
  close = 1; // closer to the face when below 1
  private rooms = new Map<string, Room>();
  private key = new THREE.DirectionalLight("#fff3e2", 3);
  private lamp = new THREE.PointLight("#ffd0a0", 0, 5, 1.4);
  private night = new THREE.DirectionalLight("#7f9ad6", 0);
  private pm: THREE.PMREMGenerator;
  private envs: Record<string, THREE.Texture> = {};
  private ao: THREE.Mesh;
  private aoU: Record<string, THREE.IUniform>;
  private aim = new THREE.Vector3();
  private dist = 2;
  private fresh = true;
  private stage: Stage = "baby";
  private accent = "#8fb0b8";
  private indoors = 0;
  private yaw = 0; private pitch = 0;
  t = 0;

  constructor(public gl: THREE.WebGLRenderer, public kit: Kit, public fine = true) {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    this.pm = new THREE.PMREMGenerator(gl);
    const k = this.key;
    k.castShadow = true;
    k.shadow.mapSize.setScalar(fine ? 2048 : 1024);
    k.shadow.bias = -0.0004;
    k.shadow.normalBias = 0.004;
    k.shadow.radius = 9;
    this.scene.add(k, k.target, this.lamp, this.night, this.night.target, this.props, this.covers);
    this.aoU = { uB: { value: FELT.map(() => new THREE.Vector4()) }, uK: { value: 1 } };
    // the shade a body casts on what it lies or stands on
    this.ao = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: this.aoU,
        vertexShader: "varying vec3 w; varying vec2 v; void main() { v = uv; vec4 q = modelMatrix * vec4( position, 1. ); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }",
        fragmentShader: `varying vec3 w; varying vec2 v; uniform vec4 uB[${FELT.length}]; uniform float uK;
	void main() { float o = 1.; for ( int i = 0; i < ${FELT.length}; i ++ ) { vec3 d = uB[ i ].xyz - w; float l = length( d ); float r = uB[ i ].w; float c = max( 0., d.y / l ); o *= 1. - clamp( c * r * r / ( l * l ), 0., 1. ) * .8; }
	vec2 e = smoothstep( vec2( 0. ), vec2( .2 ), v ) * smoothstep( vec2( 1. ), vec2( .8 ), v ); gl_FragColor = vec4( .07, .035, .02, ( 1. - o ) * uK * e.x * e.y ); }`,
      }),
    );
    this.ao.renderOrder = 2;
    this.scene.add(this.ao);
  }

  setChild(age: number, look: Look, cuts: Cut[], hair: Cut2, stage: Stage, accent: string, spot: SpotName = this.spot, pose?: PoseName) {
    const was = this.actor;
    const c = new Child(this.kit, age, look);
    c.dress(cuts);
    c.comb(hair);
    const a = new Actor(c);
    if (was) {
      was.root.removeFromParent();
      was.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); });
      a.root.position.copy(was.root.position);
      a.root.rotation.copy(was.root.rotation);
      a.mood = was.mood; a.energy = was.energy; a.pose(was.poseName, true);
    }
    this.actor = a;
    this.scene.add(a.root);
    if (stage !== this.stage || accent !== this.accent) {
      this.stage = stage; this.accent = accent;
      for (const r of this.rooms.values()) r.group.removeFromParent();
      this.rooms.clear();
      this.place = undefined;
    }
    this.go(spot, pose ?? a.poseName, true);
  }

  private build(p: Place): Room {
    let r = this.rooms.get(p);
    if (!r) {
      const young = this.stage === "baby";
      r = p === "bedroom" ? bedroom(this.stage, this.accent) : p === "kitchen" ? kitchen(this.accent, young) : p === "bathroom" ? bathroom(this.accent, young) : p === "garden" ? garden(this.accent) : clinic();
      this.rooms.set(p, r);
      r.group.traverse((o) => { o.matrixAutoUpdate = true; });
    }
    return r;
  }

  has(s: SpotName) { return !!this.build(PLACE[s]).spots[s]; }

  /** Takes the child somewhere. */
  go(s: SpotName, pose: PoseName, now = true) {
    const p = PLACE[s];
    const r = this.build(p);
    if (this.place !== p) {
      if (this.room) this.room.group.removeFromParent();
      this.scene.add(r.group);
      this.room = r;
      this.place = p;
      this.fresh = true;
    }
    if (s !== this.spot) this.fresh = true;
    this.spot = s;
    this.props.clear();
    this.covers.clear();
    const a = this.actor!;
    // a small baby lies for the doctor, and a toddler sits in the armchair without the cushion
    const real: SpotName = s === "couch" && pose === "held" ? "exam" : s === "nest" && pose === "held" && a.child.age >= 1.1 ? "lap" : s;
    if (real === "exam") pose = "backCalm";
    if (real === "lap") pose = "chair";
    let at = r.spots[real]!, seat = at.seat;
    const stool = r.named.stool;
    if (seat && stool) {
      // the stool is set to the length of the leg, but high enough for the desk, and the table's chair only comes down for long legs
      const full = stool.userData.top as number, leg = a.child.size.height * 0.262;
      const top = s === "meal" ? (leg < 0.4 ? full : Math.min(full, leg)) : Math.min(full, Math.max(leg, s === "desk" ? full * 0.86 : 0.22));
      stool.scale.y = top / full;
      at = { ...at, at: [at.at[0], top, at.at[2]] };
      seat = { ...seat, floor: top, board: seat.board && seat.board + full - top };
    }
    this.at = at;
    a.root.rotation.set(0, at.turn, 0);
    a.root.position.set(...at.at);
    const sat = a.pose(pose, now || this.fresh, seat);
    if (sat) {
      a.root.position.add(new THREE.Vector3(0, 0, sat.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), at.turn));
      if (s === "high") r.named.high!.userData.fit(sat.front, sat.sole);
    }
    const nest = r.named.nest;
    if (nest) {
      nest.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      nest.clear();
      if (real === "nest") {
        const lift = a.settle();
        nest.position.set(...at.at);
        nest.rotation.y = at.turn;
        nest.add(cradle(a.child, lift, 0.44 - at.at[1], (r.named.knit as THREE.Mesh).material as THREE.Material, (r.named.piping as THREE.Mesh).material as THREE.Material));
      }
      nest.visible = real === "nest";
    }
    this.orbit.x = this.orbit.y = 0;
    this.orbit.zoom = 1;
    this.close = 1;
    if (r.named.foam) r.named.foam.visible = r.named.water!.visible = true;
  }

  private at!: Spot;
  get here(): Spot { return this.at; }

  /** A soft sky and a warm room to be reflected in skin and eyes. */
  private env(name: string) {
    if (this.envs[name]) return this.envs[name]!;
    const s = new THREE.Scene();
    const out = name === "garden";
    const nightly = name === "night", eve = name === "evening";
    const m = (c: string, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
    const add = (w: number, h: number, mm: THREE.Material, p: [number, number, number]) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mm); o.position.set(...p); o.lookAt(0, 0, 0); s.add(o); };
    if (out) {
      s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }", fragmentShader: "varying vec3 v; void main() { float y = normalize( v ).y; vec3 c = mix( vec3( 1.05, 1.1, 1.1 ), vec3( .42, .66, 1.15 ), smoothstep( 0., .7, y ) ); c = mix( vec3( .16, .22, .08 ), c, smoothstep( - .06, .1, y ) ); gl_FragColor = vec4( c, 1. ); }" })));
      add(3, 3, m("#fff2dd", 14), [-5, 6, 5]);
    } else {
      const k = nightly ? 0.05 : 1;
      s.add(new THREE.Mesh(new THREE.BoxGeometry(9, 5, 9), [0.62, 0.6, 0.95, 0.4, 0.62, 0.62].map((v, i) => new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: new THREE.Color(nightly ? "#8d9cc8" : eve ? (i === 3 ? "#9a6c42" : "#eee0cd") : i === 3 ? "#b08a62" : i === 2 ? "#fffaf2" : "#e6e3da").multiplyScalar(v * k) }))));
      if (nightly) { add(2, 1.6, m("#ffc08a", 1.3), [3, 1.2, 1]); add(2.6, 2.8, m("#6d8fe0", 0.9), [-4.2, 0.8, 1]); }
      else if (eve) { add(2, 2, m("#ffe3c0", 11), [3.6, 2.2, 1.6]); add(1.6, 2, m("#3f5796", 0.5), [-4.2, 0.6, 1]); }
      else { add(2.6, 2.8, m("#eaf3ff", 13), [-4.3, 1, 1.4]); add(4, 1.2, m("#fff4e4", 2.2), [1, 2.4, 3]); }
    }
    const t = this.pm.fromScene(s, 0.03).texture;
    return (this.envs[name] = t);
  }

  private illuminate() {
    const { day, warm } = light(this.hour);
    const out = this.place === "garden";
    const d = day * (1 - 0.88 * this.dim);
    const dark = this.dim > 0.5, nightly = d < 0.4, evening = nightly && !dark;
    this.scene.environment = this.env(out ? "garden" : evening ? "evening" : nightly ? "night" : "day");
    this.scene.environmentIntensity = evening ? 0.85 : nightly ? 2.6 : 0.85 * (out ? 0.95 : 1) * (0.55 + 0.45 * d);
    const k = this.key;
    // after sunset the lamp takes over from the window
    this.indoors = evening ? 1 : 0;
    if (nightly) { k.color.set(dark ? "#8ea6dc" : "#ffe4c6"); k.intensity = dark ? 0.5 : 1.7; k.shadow.intensity = dark ? 0.35 : 0.85; }
    else { k.shadow.intensity = 1; k.color.set("#fff1df").lerp(new THREE.Color("#ffb87c"), warm * 0.7); k.intensity = (out ? 3.3 : 2.5) * d; }
    const l = this.lamp, lamp = this.room.named.lamp;
    const lit = nightly ? (dark ? 0.1 : 1) : 0;
    if (lamp) l.position.copy(lamp.position).setY(1.32); else l.position.set(1.1, 2.1, 0.4);
    l.intensity = lit * (lamp ? 1.1 : 0);
    const sh = this.room.named.shade as THREE.Mesh | undefined;
    if (sh) (sh.material as THREE.MeshPhysicalMaterial).emissiveIntensity = lit * 1.6;
    this.night.intensity = dark && nightly ? 0.25 : 0;
    this.night.position.set(-3, 2.6, 1.2).add(this.aim);
    this.night.target.position.copy(this.aim);
    const v = this.room.group.userData.view, p = this.room.group.userData.patch;
    if (v) { v.uDay.value = day; v.uWarm.value = warm; }
    if (p) p.uSun.value = d * (1 + warm);
    this.gl.toneMappingExposure = 0.86;
    this.scene.background = new THREE.Color(out ? "#bcd6ea" : "#cfcac0").multiplyScalar(out ? day : Math.max(0.03, d * 0.6));
  }

  /** Frames the child in the free part of the screen. */
  private frame(dt: number) {
    const a = this.actor!, b = a.child.bones, at = this.here, H = a.child.size.height;
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const list = this.close < 0.8 ? ["head", "neck_01", "spine_03"] : ["head", "hand_l", "hand_r", "foot_l", "foot_r", "pelvis", "calf_l", "calf_r"];
    for (const n of list) box.expandByPoint(b[n]!.getWorldPosition(v));
    const top = v.set(0, H * 0.13, 0).applyQuaternion(b.head!.getWorldQuaternion(new THREE.Quaternion())).add(b.head!.getWorldPosition(new THREE.Vector3()));
    box.expandByPoint(top);
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const { clear, camera } = this;
    const want = Math.max(H * 0.45, size * 0.86 + H * 0.02) * (at.near ?? 1) * (this.close < 0.8 ? this.close * 1.6 : this.close) * this.orbit.zoom;
    const fh = 1 - clear.top - clear.bottom, fw = 1 - clear.left - clear.right;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    let need = want / 2 / Math.min(tan * fh, tan * camera.aspect * fw * 1.12);
    const yaw = at.turn + at.yaw + this.orbit.x, pitch = Math.max(0.03, Math.min(1.35, at.pitch + this.orbit.y));
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 3.2);
    c.y += (at.lift ?? 0) * H;
    // never cut off the head: on wide screens step back until it fits, with room for the hair
    const up = new THREE.Vector3(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch));
    const near = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    top.sub(c);
    if (this.orbit.zoom >= 1) need = Math.max(need, (top.dot(up) + H * 0.05) / (tan * fh) + top.dot(near));
    this.aim.lerp(c, k);
    this.dist += (need - this.dist) * k;
    this.yaw += (yaw - this.yaw) * (this.fresh ? 1 : 1 - Math.exp(-dt * 9));
    this.pitch += (pitch - this.pitch) * (this.fresh ? 1 : 1 - Math.exp(-dt * 9));
    const D = this.dist;
    camera.position.set(this.aim.x + Math.sin(this.yaw) * Math.cos(this.pitch) * D, this.aim.y + Math.sin(this.pitch) * D, this.aim.z + Math.cos(this.yaw) * Math.cos(this.pitch) * D);
    if (this.place !== "garden") {
      camera.position.x = Math.max(-2.12, Math.min(2.12, camera.position.x));
      camera.position.z = Math.max(-1.75, camera.position.z);
      camera.position.y = Math.min(2.5, camera.position.y);
    }
    camera.lookAt(this.aim);
    camera.near = Math.max(0.02, D * 0.12);
    // the middle of the free space, not of the screen
    const w = this.w, h = this.h;
    camera.setViewOffset(w, h, ((clear.right - clear.left) / 2) * w, ((clear.bottom - clear.top) / 2) * h, w, h);
    camera.updateMatrixWorld();

    const l = this.key, r = Math.max(0.6, H * 0.95);
    l.target.position.copy(this.aim);
    l.position.copy(this.aim).add(this.place === "garden" ? v.set(-2.2, 3.6, 2.6) : this.indoors ? v.set(1.7, 2.9, 1.9) : v.set(-2.1, 2.7, 1.9));
    const sc = l.shadow.camera;
    if (Math.abs(sc.right - r) > 0.01) { Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 9 }); sc.updateProjectionMatrix(); }
  }
  private w = 1; private h = 1;
  resize(w: number, h: number) {
    this.w = w; this.h = h;
    this.camera.aspect = w / h;
    this.fresh = true;
  }

  private contact() {
    const a = this.actor!, H = a.child.size.height, B = this.aoU.uB!.value as THREE.Vector4[];
    const v = new THREE.Vector3();
    const big = 1.0 + 0.45 * Math.max(0, 1 - a.child.age / 8);
    FELT.forEach((n, i) => {
      a.child.bones[n]!.getWorldPosition(v);
      if (n === "head") v.add(new THREE.Vector3(0, H * 0.06, 0).applyQuaternion(a.child.bones.head!.getWorldQuaternion(new THREE.Quaternion())));
      B[i]!.set(v.x, v.y, v.z, GIRTH[i]! * H * (i === 0 ? 1 / 1.7 * big : 1) * (i ? 1 : 1));
    });
    // the same for the furniture, which has its own shading, with the thighs filled in
    const near = BODY.uBody.value, b = a.child.bones, u = new THREE.Vector3();
    for (let i = 0; i < FELT.length; i++) near[i]!.copy(B[i]!);
    near[0]!.w = H * GIRTH[0]! * 0.62 * big;
    ["l", "r"].forEach((k, i) => { b[`thigh_${k}`]!.getWorldPosition(v).lerp(b[`calf_${k}`]!.getWorldPosition(u), 0.5); near[FELT.length + i]!.set(v.x, v.y, v.z, H * 0.05); });
    b.spine_02!.getWorldPosition(v);
    near[BALLS - 1]!.set(v.x, v.y, v.z, H * 0.08);
    const s = this.here.at;
    this.ao.position.set(this.aim.x, s[1] + 0.0025, this.aim.z);
    const wide = this.spot === "cot" ? [0.66, 1.2] : this.spot === "table" ? [0.4, 0.72] : [H * 2, H * 2];
    if (this.spot === "cot") this.ao.position.set(-1.28, s[1] + 0.001, -0.85);
    if (this.spot === "table") this.ao.position.set(0.55, s[1] + 0.001, -1.36);
    this.ao.scale.set(wide[0]!, 1, wide[1]!);
    this.ao.visible = !["tub", "high", "meal", "desk", "chairside", "nest", "couch"].includes(this.spot);
  }

  update(dt: number) {
    this.t += dt;
    const a = this.actor!;
    a.update(dt);
    this.frame(dt);
    this.illuminate();
    this.contact();
    this.scene.updateMatrixWorld();
    const n = this.room.named;
    if (n.mobile) n.mobile.rotation.y += dt * 0.25;
    if (n.foam && n.wy) { const y = n.wy.position.y + 0.002 * Math.sin(this.t * 1.7); n.water!.position.y = y; n.foam.position.y = y; n.duck!.position.y = y + 0.012; n.duck!.rotation.z = 0.06 * Math.sin(this.t * 1.3); }
    this.fresh = false;
  }
  draw() { this.gl.render(this.scene, this.camera); }

  /** Where a bone is on the screen, 0..1 from the top left. */
  screen(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    return { x: v.x / 2 + 0.5, y: 0.5 - v.y / 2 };
  }
  spotOf(part: Exclude<Part, "none">, out = new THREE.Vector3()) {
    const c = this.actor!.child, b = c.bones;
    const local = (bone: string, x: number, y: number, z: number) => out.set(x, y, z).applyQuaternion(b[bone]!.getWorldQuaternion(new THREE.Quaternion())).add(b[bone]!.getWorldPosition(new THREE.Vector3()));
    if (part === "mouth") return this.mouth(out);
    if (part === "head") return local("head", 0, c.size.height * 0.075, c.size.between * 0.4);
    if (part === "belly") return local("spine_01", 0, c.size.height * 0.05, c.size.height * 0.07);
    return b[part === "handL" ? "hand_l" : part === "handR" ? "hand_r" : part === "footL" ? "foot_l" : "foot_r"]!.getWorldPosition(out);
  }
  /** The middle of the lips, in the world. */
  mouth(out = new THREE.Vector3()) {
    const c = this.actor!.child, e = c.eyes[0]!.mesh.position, r = c.eyes[1]!.mesh.position, k = c.size.between;
    out.set((e.x + r.x) / 2, e.y - k * 0.98, e.z + k * 0.36);
    return out.applyMatrix4(c.bones.head!.matrixWorld);
  }
  /** Which way the face points, in the world. */
  facing(out = new THREE.Vector3()) { return out.set(0, 0, 1).applyQuaternion(this.actor!.child.bones.head!.getWorldQuaternion(new THREE.Quaternion())); }
  touch(x: number, y: number): Part {
    const near = (["mouth", "head", "belly", "handL", "handR", "footL", "footR"] as const).map((n) => {
      const s = this.screen(this.spotOf(n));
      const reach = n === "head" ? 1 : n === "belly" ? 0.95 : n === "mouth" ? 2.6 : 1.4;
      return [n, Math.hypot((s.x - x) * this.camera.aspect, s.y - y) * reach] as const;
    }).sort((p, q) => p[1] - q[1])[0]!;
    const H = this.actor!.child.size.height, unit = H / (2 * this.dist * Math.tan((this.camera.fov * Math.PI) / 360));
    return near[1] < unit * 0.24 ? near[0] : "none";
  }
  /** A point in the world under the finger, at the depth of another point. */
  under(x: number, y: number, depth: THREE.Vector3, out = new THREE.Vector3()) {
    const z = depth.clone().project(this.camera).z;
    return out.set(x * 2 - 1, 1 - y * 2, z).unproject(this.camera);
  }
  mood(m: Mood, energy?: number) { const a = this.actor!; a.mood = m; if (energy !== undefined) a.energy = energy; }
}
