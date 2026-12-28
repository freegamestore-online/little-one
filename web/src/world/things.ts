import * as THREE from "three";
import { mat } from "./mats";
import { ball, box, group, lathe, put, ring, rod, soft, tube, turned, flat } from "./build";
import type { Stage } from "./house";

const memo = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
const steel = memo(() => mat("metal", "#c6c9cc", { rough: 0.2 }));
const oak = memo(() => mat("wood", "#c79f70"));
const white = memo(() => mat("gloss", "#f4f3ef", { rough: 0.3 }));
export const clear = (c = "#dfeef0", o = 0.3) => new THREE.MeshPhysicalMaterial({ color: c, transparent: true, opacity: o, roughness: 0.06, specularIntensity: 1, side: THREE.DoubleSide, depthWrite: false });

export function basket() {
  const m = mat("knit", "#c2a37a");
  return group(lathe([[0.1, 0], [0.13, 0.02], [0.15, 0.16], [0.14, 0.17], [0.12, 0.03], [0, 0.02]], m), ball(0.05, mat("fur", "#e6d2b3"), [0.03, 0.17, 0]), ball(0.045, mat("fur", "#9aae98"), [-0.05, 0.17, 0.03]));
}
export function pencils() {
  const g = group(lathe([[0.03, 0], [0.034, 0.005], [0.034, 0.09], [0.03, 0.09], [0.028, 0.01]], mat("gloss", "#c98f72")));
  ["#d9544d", "#e3b23c", "#3f7f6b", "#3e68a8", "#8c5aa0"].forEach((c, i) => g.add(rod(0.0035, 0.15, mat("paint", c), [Math.cos(i * 1.3) * 0.015, 0.09, Math.sin(i * 1.3) * 0.015], [Math.sin(i * 1.3) * 0.15, 0, -Math.cos(i * 1.3) * 0.15], 0.0035, 6)));
  return g;
}
export function laptop() {
  const s = mat("metal", "#a9adb2", { rough: 0.35 });
  const screen = new THREE.MeshStandardMaterial({ color: "#0d1116", emissive: "#9fb9d6", emissiveIntensity: 0.35, roughness: 0.2 });
  return group(box(0.31, 0.014, 0.21, s, [0, 0.007, 0], 0.005), box(0.27, 0.002, 0.1, mat("matt", "#23272c"), [0, 0.0145, -0.03], 0.001), put(group(box(0.31, 0.2, 0.007, s, [0, 0.1, 0], 0.003), box(0.29, 0.18, 0.002, screen, [0, 0.102, 0.0035], 0.001)), [0, 0.012, -0.105], [-0.28, 0, 0]));
}
export function stool(h: number, seat: THREE.Material, legs: THREE.Material) {
  const g = group(soft(0.36, 0.06, 0.34, seat, [0, h, 0], 0.2), box(0.34, 0.02, 0.32, legs, [0, h - 0.035, 0], 0.008));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(rod(0.012, h - 0.04, legs, [x * 0.13, (h - 0.04) / 2, z * 0.12], [z * -0.06, 0, x * 0.06], 0.017));
  return g;
}
export function chair(seat: THREE.Material, wood: THREE.Material) {
  const g = stool(0.44, seat, wood);
  for (const x of [-1, 1]) g.add(rod(0.013, 0.5, wood, [x * 0.15, 0.66, -0.17], [-0.12, 0, 0]));
  for (const y of [0.68, 0.79, 0.88]) g.add(box(0.33, 0.045, 0.014, wood, [0, y, -0.175 - (y - 0.66) * 0.12], 0.006, [-0.12, 0, 0]));
  return g;
}
export function highchair(seat: THREE.Material, wood: THREE.Material, w: THREE.Material) {
  const g = group(soft(0.32, 0.05, 0.3, seat, [0, 0.52, 0], 0.15), soft(0.32, 0.4, 0.05, seat, [0, 0.72, -0.17], 0.1, [-0.12, 0, 0]), box(0.36, 0.42, 0.02, w, [0, 0.72, -0.205], 0.01, [-0.12, 0, 0]), box(0.36, 0.025, 0.36, w, [0, 0.485, 0], 0.01));
  for (const x of [-1, 1]) { g.add(box(0.025, 0.03, 0.34, w, [x * 0.185, 0.67, 0.02], 0.01), box(0.025, 0.2, 0.03, w, [x * 0.185, 0.58, -0.12], 0.008)); for (const z of [-1, 1]) g.add(rod(0.014, 0.5, wood, [x * 0.2, 0.24, z * 0.19], [z * -0.12, 0, x * 0.12], 0.02)); }
  const tray = group(box(0.46, 0.018, 0.28, w, [0, 0, 0], 0.009), box(0.46, 0.025, 0.012, w, [0, 0.014, 0.136], 0.005), box(0.012, 0.025, 0.28, w, [0.226, 0.014, 0], 0.005), box(0.012, 0.025, 0.28, w, [-0.226, 0.014, 0], 0.005));
  put(tray, [0, 0.69, 0.2]);
  g.add(tray);
  return g;
}
export function fruit() {
  const g = group(lathe([[0.05, 0], [0.12, 0.04], [0.15, 0.09], [0.145, 0.09], [0.11, 0.045], [0, 0.02]], mat("gloss", "#e8e2d6")));
  [["#c9402f", -0.05, 0], ["#d98a2b", 0.05, 0.03], ["#7f9f3a", 0, -0.06], ["#d9402f", 0.03, 0.08]].forEach(([c, x, z]) => g.add(ball(0.042, mat("gloss", c as string, { rough: 0.35 }), [x as number, 0.09, z as number])));
  g.add(tube([[-0.09, 0.09, 0.02], [-0.06, 0.14, 0.07], [0, 0.15, 0.09]], 0.017, mat("matt", "#e2b93b")));
  return g;
}
export function kettle() {
  return group(turned([[0.07, 0], [0.085, 0.03], [0.078, 0.1], [0.055, 0.16], [0.05, 0.17]], steel()), ball(0.012, mat("matt", "#222"), [0, 0.18, 0]), tube([[0.05, 0.16, 0], [0.12, 0.17, 0], [0.13, 0.1, 0], [0.09, 0.05, 0]], 0.009, mat("matt", "#222")), tube([[-0.07, 0.09, 0], [-0.1, 0.12, 0], [-0.115, 0.15, 0]], 0.012, steel()));
}
export function steriliser() {
  const g = group(lathe([[0.1, 0], [0.11, 0.01], [0.11, 0.06], [0, 0.06]], white()), lathe([[0.1, 0.06], [0.1, 0.24], [0.06, 0.27], [0, 0.275]], clear("#e8f2f4", 0.35)));
  for (let i = 0; i < 3; i++) g.add(put(bottle(false).group, [Math.cos(i * 2.1) * 0.045, 0.06, Math.sin(i * 2.1) * 0.045]));
  return g;
}

/** A baby's bottle. The milk sinks as it is drunk. */
export function bottle(full = true) {
  const g = new THREE.Group();
  const R = 0.026;
  const milk = lathe([[0, 0.004], [R - 0.003, 0.006], [R - 0.003, 0.1], [0, 0.1]], new THREE.MeshPhysicalMaterial({ color: "#fbf4e6", roughness: 0.3 }));
  milk.visible = full;
  const marks = mat("matt", "#7a97a0");
  g.add(milk, lathe([[0, 0], [R - 0.002, 0.001], [R, 0.006], [R, 0.112], [R - 0.004, 0.12]], clear("#eaf4f6", 0.26)), lathe([[R - 0.003, 0.114], [R + 0.002, 0.116], [R + 0.002, 0.134], [R - 0.005, 0.138]], mat("gloss", "#7fa6ad")), turned([[R - 0.006, 0.137], [0.014, 0.143], [0.0085, 0.15], [0.0075, 0.16], [0.0058, 0.166], [0.001, 0.168]], new THREE.MeshPhysicalMaterial({ color: "#ead9bd", roughness: 0.35, transparent: true, opacity: 0.92 })));
  for (let i = 1; i < 6; i++) g.add(box(i % 2 ? 0.006 : 0.01, 0.0008, 0.0008, marks, [0, 0.015 + i * 0.015, R], 0.0002));
  return { group: g, milk };
}
export function spoon(c = "#7fa6ad") {
  const m = mat("gloss", c);
  const food = ball(0.011, mat("matt", "#d98b3a", { rough: 0.5 }), [0, 0.004, 0], [1, 0.5, 1.35]);
  const b = lathe([[0, 0], [0.008, 0.001], [0.0125, 0.006], [0.0118, 0.006], [0, 0.002]], m);
  b.scale.set(1, 1, 1.45);
  return { group: group(b, food, tube([[0, 0.005, 0.017], [0, 0.007, 0.05], [0, 0.012, 0.12]], 0.0034, m)), food };
}
export function bowl(c: string, food: string) {
  return group(lathe([[0.03, 0], [0.034, 0.002], [0.058, 0.03], [0.062, 0.036], [0.058, 0.036], [0.03, 0.006]], mat("gloss", c)), ball(0.052, mat("cloth", food), [0, 0.018, 0], [1, 0.25, 1]));
}
export function plate(kind: "pasta" | "veg" | "toast" | "salad" | "treat") {
  const g = group(lathe([[0, 0.002], [0.07, 0.002], [0.11, 0.014], [0.112, 0.017], [0.07, 0.007], [0, 0.007]], mat("gloss", "#eef0ee")));
  const col = { pasta: ["#d9a441", "#c4472e"], veg: ["#4f8a3c", "#e07b2e"], toast: ["#c98f4e", "#e9c65a"], salad: ["#6fa03f", "#cf3f33"], treat: ["#5d3a26", "#e8a7b4"] }[kind];
  let s = 4;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  if (kind === "toast") g.add(box(0.1, 0.014, 0.1, mat("knit", col[0]!), [-0.01, 0.016, 0], 0.007, [0, 0.3, 0]), ball(0.034, mat("gloss", "#fbf8ef"), [0, 0.024, 0], [1, 0.18, 1]), ball(0.013, mat("gloss", "#eaa92e"), [0, 0.029, 0], [1, 0.55, 1]));
  else for (let i = 0; i < 26; i++) {
    const a = r() * 6.3, d = Math.sqrt(r()) * 0.062;
    const m = mat(kind === "veg" && i % 3 === 0 ? "hedge" : "gloss", col[i % 3 === 0 ? 0 : 1]!, { rough: 0.45 });
    if (kind === "pasta") g.add(i % 5 ? ring(0.012, 0.004, mat("gloss", col[0]!, { rough: 0.4 }), [Math.cos(a) * d, 0.014 + r() * 0.012, Math.sin(a) * d], [r() * 3, r() * 3, 0]) : ball(0.012, mat("gloss", col[1]!, { rough: 0.4 }), [Math.cos(a) * d, 0.026, Math.sin(a) * d], [1.3, 0.5, 1]));
    else g.add(ball(0.013, m, [Math.cos(a) * d, 0.015 + r() * 0.01, Math.sin(a) * d], [1, 0.8, 1.3], 12));
  }
  return g;
}
export function cup(c = "#c98f72") {
  return group(lathe([[0, 0.002], [0.024, 0.002], [0.031, 0.07], [0.029, 0.07], [0.023, 0.006]], mat("gloss", c)), ring(0.017, 0.0035, mat("gloss", c), [0.04, 0.036, 0]));
}
export function sponge() { return box(0.085, 0.034, 0.06, mat("fur", "#ecc75a"), [0, 0, 0], 0.014); }
export function duck() {
  const y = mat("gloss", "#efc33e", { rough: 0.35 }), o = mat("gloss", "#e07a2c");
  return group(ball(0.032, y, [0, 0.012, 0], [1, 0.72, 1.3]), ball(0.02, y, [0, 0.044, 0.018]), ball(0.009, o, [0, 0.042, 0.038], [1.2, 0.45, 1]), ball(0.003, mat("gloss", "#111"), [0.012, 0.05, 0.032]), ball(0.003, mat("gloss", "#111"), [-0.012, 0.05, 0.032]), ball(0.012, y, [0, 0.022, -0.04], [0.8, 0.8, 1]));
}
export function towel(c: string) { return box(0.42, 0.012, 0.32, mat("rug", c), [0, 0, 0], 0.006); }
export function nappy() { return group(soft(0.13, 0.03, 0.17, mat("cloth", "#fbfbf9"), [0, 0, 0], 0.2), box(0.13, 0.006, 0.02, mat("cloth", "#bcd6dc"), [0, 0.014, 0.05], 0.002)); }
export function wipes() { return group(box(0.17, 0.05, 0.1, mat("gloss", "#dbe8ea", { rough: 0.4 }), [0, 0.025, 0], 0.012), box(0.08, 0.006, 0.05, white(), [0, 0.052, 0], 0.003), soft(0.05, 0.02, 0.05, mat("cloth", "#ffffff"), [0, 0.062, 0], 0.5)); }
export function tubeOf(c: string) { return group(rod(0.017, 0.09, mat("gloss", c, { rough: 0.35 }), [0, 0.065, 0], [0, 0, 0], 0.02), rod(0.014, 0.02, white(), [0, 0.01, 0])); }
export function rattle() {
  return group(ball(0.026, mat("gloss", "#e7b96a"), [0, 0.09, 0]), ring(0.031, 0.005, mat("gloss", "#c98f72"), [0, 0.09, 0], [Math.PI / 2, 0, 0]), rod(0.006, 0.07, oak(), [0, 0.035, 0]), ring(0.018, 0.005, oak(), [0, -0.012, 0]));
}
export function teddy(c = "#a97b53") {
  const f = mat("fur", c), l = mat("fur", "#dcbf98"), k = mat("gloss", "#17110d");
  const g = group(ball(0.085, f, [0, 0.1, 0], [1, 1.1, 0.9]), ball(0.062, l, [0, 0.095, 0.032], [0.9, 1, 0.85]), ball(0.072, f, [0, 0.235, 0.01], [1.05, 0.95, 0.95]), ball(0.034, l, [0, 0.22, 0.065], [1.1, 0.85, 0.9]), ball(0.01, k, [0, 0.232, 0.096], [1.3, 0.9, 0.8]));
  for (const x of [-1, 1]) g.add(ball(0.027, f, [x * 0.058, 0.295, 0], [1, 1, 0.6]), ball(0.0075, k, [x * 0.027, 0.25, 0.073]), ball(0.034, f, [x * 0.095, 0.13, 0.03], [0.8, 1.6, 0.85]), ball(0.04, f, [x * 0.06, 0.035, 0.085], [0.9, 0.9, 1.5]), ball(0.026, l, [x * 0.062, 0.038, 0.14], [1, 1, 0.4]));
  return g;
}
export function blocks() {
  const g = new THREE.Group();
  const c = ["#d3705a", "#e7b96a", "#7fa6ad", "#9aae98", "#8c7aa8"];
  ([[0, 0.025, 0, 0.1], [0.06, 0.025, 0.02, 0.5], [0.03, 0.075, 0.01, -0.2], [-0.09, 0.025, 0.05, 0.9], [0.03, 0.125, 0.012, 0.3]] as const).forEach(([x, y, z, r], i) => g.add(box(0.05, 0.05, 0.05, mat("wood", c[i]!), [x, y, z], 0.005, [0, r, 0])));
  return g;
}
export function book(c = "#7d9cb5") {
  const page = mat("matt", "#fbf7ec", { side: THREE.DoubleSide, pattern: "float ln = step( .55, fract( p.y * 130. ) ) * step( abs( p.y ), .05 ) * step( .012, abs( p.x ) ) * step( abs( p.x ), .06 ); col = mix( col, vec3( .3 ), ln * .55 );" });
  const half = (s: number) => {
    const g = new THREE.PlaneGeometry(0.085, 0.13, 10, 1);
    const a = g.attributes.position!;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i) + 0.0425; a.setXYZ(i, s * x, a.getY(i), 0.012 * Math.sin((x / 0.085) * 2.6)); }
    g.computeVertexNormals();
    return new THREE.Mesh(g, page);
  };
  return group(half(1), half(-1), box(0.18, 0.138, 0.003, mat("cloth", c), [0, 0, -0.004], 0.001));
}
export function phone() {
  const s = new THREE.MeshStandardMaterial({ color: "#0a0c10", emissive: "#a9c4e6", emissiveIntensity: 0.7, roughness: 0.1 });
  return { group: group(box(0.07, 0.145, 0.008, mat("gloss", "#1d2126"), [0, 0, 0], 0.004), box(0.064, 0.136, 0.001, s, [0, 0, 0.0042], 0.0004)), screen: s };
}
export function guitar() {
  const w = mat("wood", "#b8763a", { rough: 0.25 }), d = mat("wood", "#4a2f1e");
  const g = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(0.26, 0, 0.25, 0.24, 0.13, 0.27);
  sh.bezierCurveTo(0.12, 0.3, 0.17, 0.46, 0, 0.46);
  sh.bezierCurveTo(-0.17, 0.46, -0.12, 0.3, -0.13, 0.27);
  sh.bezierCurveTo(-0.25, 0.24, -0.26, 0, 0, 0);
  const b = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.062, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 24 }), w);
  b.castShadow = b.receiveShadow = true;
  g.add(b, rod(0.048, 0.002, mat("matt", "#120c08"), [0, 0.28, 0.0695], [Math.PI / 2, 0, 0]), box(0.05, 0.5, 0.02, d, [0, 0.62, 0.077], 0.006), box(0.07, 0.13, 0.015, d, [0, 0.93, 0.072], 0.006), box(0.13, 0.016, 0.012, d, [0, 0.12, 0.074], 0.004));
  for (let i = 0; i < 6; i++) g.add(box(0.0009, 0.77, 0.0009, steel(), [-0.0175 + i * 0.007, 0.5, 0.089], 0.0003));
  return g;
}
export function thermometer() { return group(box(0.024, 0.12, 0.014, white(), [0, 0.06, 0], 0.007), box(0.016, 0.03, 0.002, new THREE.MeshStandardMaterial({ color: "#1d2a24", emissive: "#7fd6a4", emissiveIntensity: 0.4 }), [0, 0.085, 0.0075], 0.0008), rod(0.004, 0.03, steel(), [0, -0.012, 0], [0, 0, 0], 0.005)); }
export function dummy() { return group(ball(0.0075, new THREE.MeshPhysicalMaterial({ color: "#e6cfa6", roughness: 0.3 }), [0, 0, -0.012], [1, 0.9, 1.5]), ball(0.02, mat("gloss", "#9fc0c4"), [0, 0, 0], [1.15, 0.85, 0.28]), ring(0.011, 0.0025, white(), [0, -0.004, 0.01], [0.3, 0, 0])); }
export function brush(c: string) { const m = mat("gloss", c); return group(box(0.009, 0.13, 0.006, m, [0, 0.065, 0], 0.003), box(0.01, 0.025, 0.009, mat("fur", "#f6f6f2"), [0, 0.127, 0.007], 0.002)); }
export function brushes() {
  return group(lathe([[0.028, 0], [0.031, 0.004], [0.031, 0.085], [0.028, 0.085], [0.026, 0.008]], mat("gloss", "#dfe7e4")), put(brush("#6f97a8"), [0.008, 0.01, 0], [0.1, 0, -0.16]), put(brush("#d3705a"), [-0.01, 0.01, 0.004], [-0.05, 0, 0.2]));
}
export function syringe() { return group(rod(0.006, 0.055, clear("#eef6f8", 0.5), [0, 0, 0]), rod(0.0052, 0.03, mat("gloss", "#e58aa0"), [0, -0.01, 0]), rod(0.0035, 0.045, white(), [0, 0.045, 0]), rod(0.009, 0.003, white(), [0, 0.068, 0]), rod(0.002, 0.012, white(), [0, -0.033, 0])); }
export function stethoscope() { const d = mat("matt", "#2d3b44"); return group(rod(0.02, 0.012, steel(), [0, 0, 0], [Math.PI / 2, 0, 0]), tube([[0, 0.01, 0], [0.01, 0.08, 0.03], [0.05, 0.17, 0.05], [0.12, 0.25, 0.04]], 0.0045, d)); }
export function backpack(c: string) { const m = mat("cloth", c), d = mat("cloth", "#3d4650"); return group(soft(0.28, 0.36, 0.14, m, [0, 0.18, 0], 0.15), soft(0.22, 0.17, 0.07, m, [0, 0.12, 0.09], 0.15), box(0.2, 0.008, 0.01, d, [0, 0.19, 0.125]), tube([[-0.05, 0.36, 0], [0, 0.42, 0], [0.05, 0.36, 0]], 0.008, d)); }

export function shelf(stage: Stage, accent: string) {
  const w = mat("paint", "#f0eeea");
  const g = new THREE.Group();
  const H = stage === "teen" ? 1.3 : 0.92, n = stage === "teen" ? 4 : 3, W = 0.72;
  g.add(box(0.025, H, 0.28, w, [-W / 2, H / 2, 0]), box(0.025, H, 0.28, w, [W / 2, H / 2, 0]), flat(W, H, mat("paint", "#dcdad4"), [0, H / 2, -0.135]));
  for (let i = 0; i <= n; i++) g.add(box(W, 0.025, 0.28, w, [0, 0.05 + ((H - 0.06) * i) / n, 0]));
  let s = 9;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const step = (H - 0.06) / n;
  const colors = ["#c98f72", "#7d9cb5", "#e3b965", "#9aae98", "#d8d2c4", "#6b5d7a", "#b5523f", accent];
  for (let i = 0; i < n; i++) {
    const y = 0.063 + step * i;
    const books = stage === "teen" ? 17 : stage === "child" ? 9 : i === 1 ? 7 : 0;
    let x = -W / 2 + 0.03;
    for (let k = 0; k < books && x < W / 2 - 0.05; k++) {
      const t = 0.016 + r() * 0.02, h = Math.min(step - 0.05, 0.16 + r() * 0.09);
      g.add(box(t, h, 0.17, mat("cloth", colors[Math.floor(r() * 8)]!), [x + t / 2, y + h / 2, 0.02], 0.003, [0, 0, r() < 0.1 ? 0.1 : 0]));
      x += t + 0.002;
    }
    if (stage !== "teen" && i !== 1) g.add(put(basket(), [-0.18, y, 0.02]), i === 2 ? put(blocks(), [0.16, y, 0]) : ball(0.07, mat("gloss", accent, { rough: 0.45 }), [0.17, y + 0.07, 0.02]));
  }
  g.add(put(stage === "teen" ? plant() : teddy("#c9a27a"), [0.18, H + 0.003, 0], [0, -0.3, 0]));
  if (stage === "baby") g.add(put(lampy(), [-0.2, H + 0.003, 0]));
  return g;
}
export function lampy() { return group(ball(0.075, new THREE.MeshPhysicalMaterial({ color: "#fff3dc", emissive: "#ffbe74", emissiveIntensity: 0.12, roughness: 0.5 }), [0, 0.08, 0], [1, 0.95, 1]), rod(0.04, 0.015, oak(), [0, 0.008, 0])); }
export function plant() {
  const g = group(lathe([[0.045, 0], [0.06, 0.1], [0.055, 0.1], [0, 0.09]], mat("matt", "#c98f72")));
  const m = mat("matt", "#4f7a45", { side: THREE.DoubleSide, rough: 0.5 });
  for (let i = 0; i < 14; i++) { const a = i * 2.4, l = 0.12 + (i % 4) * 0.03; g.add(put(ball(0.03, m, [0, 0, 0], [0.8, 0.12, 1.9], 14), [Math.cos(a) * l * 0.6, 0.13 + l * 0.8 - (i % 3) * 0.02, Math.sin(a) * l * 0.6], [-0.5 * Math.cos(a), -a + Math.PI / 2, 0.4])); g.children.at(-1)!.scale.set(0.8, 0.12, 1.9); }
  return g;
}
/** Water in the shape of the tub. */
export function pool(w: number, l: number, round = 56, rings = 8) {
  const g = new THREE.RingGeometry(0.001, 1, round, rings).rotateX(-Math.PI / 2);
  const a = g.attributes.position!;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), z = a.getZ(i), r = Math.hypot(x, z), n = (Math.abs(x) ** 3.2 + Math.abs(z) ** 3.2) ** (1 / 3.2) || 1;
    a.setXYZ(i, ((x / n) * r * w) / 2, 0, ((z / n) * r * l) / 2);
  }
  return g;
}
/** Suds on the water: a soft heap, highest around the child, with bubbles along its edges. */
export function foam(w: number, l: number, deep: number, heart: number) {
  const g = new THREE.Group();
  const geo = pool(w, l, 90, 46);
  const P = geo.attributes.position!;
  const wave = (x: number, z: number) => Math.sin(x * 1.7 + 2.1 * Math.sin(z * 1.3)) * Math.sin(z * 1.9 + 1.4 * Math.sin(x * 1.1 + 2)) ;
  const up = (x: number, z: number) => {
    const X = x / deep, Z = z / deep;
    const lumps = 0.4 + 0.42 * wave(X * 0.8, Z * 0.8) + 0.12 * wave(X * 1.7 + 5, Z * 1.7);
    const near = Math.exp(-((x / (w * 0.42)) ** 2 + ((z - heart) / (l * 0.27)) ** 2));
    return deep * (lumps * 0.85 - 0.16 + 0.75 * near);
  };
  for (let i = 0; i < P.count; i++) P.setY(i, Math.max(-0.004, up(P.getX(i), P.getZ(i))));
  geo.computeVertexNormals();
  const suds = new THREE.MeshPhysicalMaterial({ color: "#fbfdfd", roughness: 0.42, sheen: 0.8, sheenColor: new THREE.Color("#e2f1ff"), sheenRoughness: 0.5 });
  suds.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vP;
vec2 h2( vec2 p ) { return fract( sin( vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) ) ) * 43758.5 ); }
float bub( vec2 p ) { vec2 i = floor( p ), f = fract( p ); float m = 1.; for ( int y = -1; y < 2; y ++ ) for ( int x = -1; x < 2; x ++ ) { vec2 o = vec2( float( x ), float( y ) ); vec2 q = o + h2( i + o ) - f; m = min( m, dot( q, q ) ); } return sqrt( max( 0., .7 - m ) ); }
float sud; `)
      .replace("#include <map_fragment>", `{ if ( vP.y < .0006 ) discard; vec2 p = vP.xz * ( 1. + vP.y ); float big = bub( p * 62. ), fine = bub( p * 170. ); sud = big * .0026 + fine * .0009;
	diffuseColor.rgb *= .8 + .24 * big; diffuseColor.rgb = mix( vec3( .72, .88, .92 ), diffuseColor.rgb, smoothstep( 0., .009, vP.y ) ); }`)
      .replace("#include <normal_fragment_maps>", `{ vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition ); vec3 r1 = cross( dy, normal ), r2 = cross( normal, dx ); float det = dot( dx, r1 ) * faceDirection; normal = normalize( abs( det ) * normal - sign( det ) * ( dFdx( sud ) * r1 + dFdy( sud ) * r2 ) ); }`);
  };
  const heap = new THREE.Mesh(geo, suds);
  heap.receiveShadow = heap.castShadow = true;
  g.add(heap);
  // loose bubbles, mostly on the slopes
  const n = 420, size = deep * 0.16;
  const o = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshPhysicalMaterial({ color: "#f4fbff", roughness: 0.08, transparent: true, opacity: 0.5, clearcoat: 1 }), n);
  let s = 5;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.97, e = (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (-1 / 3.2);
    const x = (Math.cos(a) * d * e * w) / 2, z = (Math.sin(a) * d * e * l) / 2, k = size * (0.3 + 1.1 * r() ** 3);
    o.setMatrixAt(i, M.makeScale(k, k * 0.8, k).setPosition(x, Math.max(0, up(x, z)) + k * 0.25, z));
  }
  g.add(o);
  return g;
}
export function blades(n: number, r0: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.004, 0, 0, 0.004, 0, 0, 0.003, 0.03, 0.006, -0.003, 0.03, 0.006, 0.0005, 0.05, 0.022], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
  const o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#b9d872", roughness: 0.7, side: THREE.DoubleSide }), n * 3);
  let s = 3;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n * 3; i++) {
    const a = r() * 6.283, d = r0 * Math.sqrt(r()), k = 0.6 + r() * 0.9;
    M.compose(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), q.setFromAxisAngle(up, r() * 6.3), new THREE.Vector3(k, k, k));
    o.setMatrixAt(i, M);
    o.setColorAt(i, new THREE.Color().setHSL(0.2 + r() * 0.07, 0.5, 0.55 + r() * 0.35));
  }
  o.receiveShadow = true;
  return o;
}
