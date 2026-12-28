import * as THREE from "three";
import { box, group, put, rod, soft } from "./build";

/** A high chair whose seat and footrest are set to the child. */
export function highchair(seat: THREE.Material, wood: THREE.Material, w: THREE.Material) {
  const g = group(soft(0.32, 0.42, 0.05, seat, [0, 0.735, -0.17], 0.06, [-0.12, 0, 0]), box(0.36, 0.46, 0.02, w, [0, 0.725, -0.205], 0.01, [-0.12, 0, 0]));
  // measured from the back, so that a longer thigh pulls the front edge out
  const pad = group(soft(0.32, 0.05, 0.3, seat, [0, 0, 0.15], 0.15)), board = group(box(0.36, 0.025, 0.34, w, [0, 0, 0.17], 0.01)), rest = group(box(0.375, 0.02, 0.13, wood, [0, 0, 0], 0.009));
  put(pad, [0, 0.52, -0.15]); put(board, [0, 0.485, -0.18]); put(rest, [0, 0.3, 0.12]);
  g.add(pad, board, rest);
  for (const x of [-1, 1]) { g.add(box(0.04, 0.036, 0.38, wood, [x * 0.174, 0.462, 0], 0.012), box(0.025, 0.03, 0.34, w, [x * 0.185, 0.67, 0.02], 0.01), box(0.025, 0.2, 0.03, w, [x * 0.185, 0.58, -0.12], 0.008)); for (const z of [-1, 1]) g.add(rod(0.014, 0.47, wood, [x * 0.2, 0.232, z * 0.19], [z * -0.12, 0, x * 0.12], 0.02)); }
  const tray = group(box(0.46, 0.018, 0.28, w, [0, 0, 0], 0.009), box(0.46, 0.025, 0.012, w, [0, 0.014, 0.136], 0.005), box(0.012, 0.025, 0.28, w, [0.226, 0.014, 0], 0.005), box(0.012, 0.025, 0.28, w, [-0.226, 0.014, 0], 0.005));
  put(tray, [0, 0.69, 0.2]);
  g.add(tray);
  g.userData.fit = (front: number, sole: number) => {
    const deep = front + 0.15;
    pad.scale.z = deep / 0.3;
    board.scale.z = (deep + 0.045) / 0.34;
    rest.position.set(0, 0.545 + sole - 0.011, front + 0.045);
  };
  return g;
}
