import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Small helpers for making furniture out of rounded shapes. */
export type P3 = [number, number, number];
export const put = <T extends THREE.Object3D>(o: T, p: P3, r: P3 = [0, 0, 0]): T => {
  o.position.set(...p);
  o.rotation.set(...r);
  return o;
};
const lit = (m: THREE.Mesh) => ((m.castShadow = m.receiveShadow = true), m);
export const box = (w: number, h: number, d: number, m: THREE.Material, p: P3 = [0, 0, 0], round = 0.008, r: P3 = [0, 0, 0]) =>
  put(lit(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, round > 0.02 ? 5 : 2, Math.min(round, w / 2.01, h / 2.01, d / 2.01)), m)), p, r);
export const rod = (rad: number, h: number, m: THREE.Material, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], top = rad, seg = 18) => put(lit(new THREE.Mesh(new THREE.CylinderGeometry(top, rad, h, seg), m)), p, r);
export const ball = (rad: number, m: THREE.Material, p: P3 = [0, 0, 0], s: P3 = [1, 1, 1], seg = 28) => {
  const o = put(lit(new THREE.Mesh(new THREE.SphereGeometry(rad, seg, Math.round(seg * 0.7)), m)), p);
  o.scale.set(...s);
  return o;
};
export const turned = (pts: [number, number][], m: THREE.Material, p: P3 = [0, 0, 0], seg = 32) => {
  const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return put(lit(new THREE.Mesh(new THREE.LatheGeometry(c.getPoints(pts.length * 5), seg), m)), p);
};
export const lathe = (pts: [number, number][], m: THREE.Material, p: P3 = [0, 0, 0], seg = 32) => put(lit(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), m)), p);
export const ring = (rad: number, thick: number, m: THREE.Material, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], arc = Math.PI * 2) => {
  const o = put(lit(new THREE.Mesh(new THREE.TorusGeometry(rad, thick, thick > 0.05 ? 32 : 14, 48, arc), m)), p, r);
  // an open ring gets rounded ends
  if (arc < 6.28) for (const a of [0, arc]) o.add(ball(thick * 0.99, m, [rad * Math.cos(a), rad * Math.sin(a), 0]));
  return o;
};
export const tube = (pts: P3[], rad: number, m: THREE.Material, seg = 40) => lit(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, rad, 10), m));
export const flat = (w: number, h: number, m: THREE.Material, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0]) => {
  const o = put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), p, r);
  o.receiveShadow = true;
  return o;
};
export const group = (...o: THREE.Object3D[]) => {
  const g = new THREE.Group();
  g.add(...o);
  return g;
};
/** Something soft: a box pushed out in the middle and dented by hand. */
export const soft = (w: number, h: number, d: number, m: THREE.Material, p: P3 = [0, 0, 0], puff = 0.5, r: P3 = [0, 0, 0]) => {
  const g = new RoundedBoxGeometry(w, h, d, 10, Math.min(w, h, d) * 0.46);
  const a = g.attributes.position!;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    const k = 1 + puff * (1 - (2 * x / w) ** 2) * (1 - (2 * z / d) ** 2) + 0.05 * Math.sin(x * 23 + z * 17);
    a.setY(i, y * k);
  }
  g.computeVertexNormals();
  return put(lit(new THREE.Mesh(g, m)), p, r);
};
