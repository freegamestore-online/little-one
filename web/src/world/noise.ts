import { DataTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, RGBAFormat } from "three";

/** One small repeating texture that everything borrows its unevenness from. R: broad, G: pores, B: fine grain, A: threads. */
let made: DataTexture | undefined;
export function grain(): DataTexture {
  if (made) return made;
  const n = 256;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const value = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, rnd);
    return (x: number, y: number) => {
      const u = (x / n) * cells, v = (y / n) * cells;
      const i = Math.floor(u), j = Math.floor(v);
      const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
      const a = f(u - i), b = f(v - j);
      const at = (p: number, q: number) => g[(q % cells) * cells + (p % cells)]!;
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const oct = [4, 8, 16, 32].map(value);
  const fine = [64, 128].map(value);
  const pts = Array.from({ length: 900 }, () => [rnd() * n, rnd() * n] as const);
  const cell: number[][] = Array.from({ length: 1024 }, () => []);
  pts.forEach(([x, y], i) => cell[(y >> 3) * 32 + (x >> 3)]!.push(i));
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let d1 = 99, d2 = 99;
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++)
          for (const i of cell[(((y >> 3) + b + 32) % 32) * 32 + (((x >> 3) + a + 32) % 32)]!) {
            let dx = Math.abs(pts[i]![0] - x), dy = Math.abs(pts[i]![1] - y);
            if (dx > n / 2) dx = n - dx;
            if (dy > n / 2) dy = n - dy;
            const d = Math.hypot(dx, dy);
            if (d < d1) ((d2 = d1), (d1 = d));
            else if (d < d2) d2 = d;
          }
      const o = (y * n + x) * 4;
      data[o] = 255 * (oct[0]!(x, y) * 0.5 + oct[1]!(x, y) * 0.27 + oct[2]!(x, y) * 0.15 + oct[3]!(x, y) * 0.08);
      data[o + 1] = 255 * Math.min(1, (d2 - d1) / 5);
      data[o + 2] = 255 * (fine[0]!(x, y) * 0.6 + fine[1]!(x, y) * 0.4);
      data[o + 3] = 255 * (0.5 + 0.25 * Math.sin((x / n) * Math.PI * 128) * (((y >> 1) & 1) * 2 - 1) + 0.25 * Math.sin((y / n) * Math.PI * 128));
    }
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (made = t);
}
