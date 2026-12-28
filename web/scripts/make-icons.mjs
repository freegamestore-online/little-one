// Draws the PNG icons from public/icon.svg, so there is one picture to keep.
// It reads only what that file uses: rect, ellipse and path (M, C, Z).
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const dir = new URL("../public/", import.meta.url);
const shapes = [...readFileSync(new URL("icon.svg", dir), "utf8").matchAll(/<(rect|ellipse|path)\s([^>]*?)\/>/g)].map(([, tag, attrs]) => {
  const a = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const rgb = [1, 3, 5].map((i) => parseInt(a.fill.slice(i, i + 2), 16));
  if (tag === "rect") return { rgb, hit: () => true };
  if (tag === "ellipse") return { rgb, hit: (x, y) => ((x - a.cx) / a.rx) ** 2 + ((y - a.cy) / a.ry) ** 2 <= 1 };
  const n = [...a.d.matchAll(/-?[\d.]+/g)].map(Number);
  const pts = [[n[0], n[1]]];
  for (let i = 2; i < n.length; i += 6) {
    const [x0, y0] = pts.at(-1);
    for (let k = 1; k <= 24; k++) {
      const t = k / 24, u = 1 - t;
      const at = (p, j) => u ** 3 * p + 3 * u * u * t * n[i + j] + 3 * u * t * t * n[i + j + 2] + t ** 3 * n[i + j + 4];
      pts.push([at(x0, 0), at(y0, 1)]);
    }
  }
  return {
    rgb,
    hit: (x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    },
  };
});

const crc = (buf) => {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

for (const size of [192, 512]) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  const fine = 3;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let s = 0; s < fine * fine; s++) {
        const px = ((x + ((s % fine) + 0.5) / fine) / size) * 512, py = ((y + (Math.floor(s / fine) + 0.5) / fine) / size) * 512;
        const top = shapes.findLast((q) => q.hit(px, py));
        for (let i = 0; i < 3; i++) sum[i] += top.rgb[i];
      }
      for (let i = 0; i < 3; i++) raw[y * (size * 3 + 1) + 1 + x * 3 + i] = Math.round(sum[i] / (fine * fine));
    }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  writeFileSync(new URL(`icon-${size}.png`, dir), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
}
