// Makes public/cloth.bin, the folds of the teenagers' clothes. It lets each garment fall on a body once, as real cloth does.
// The live game's own file is reused while nothing it depends on has changed. Without the file the clothes are plainer, so
// trouble here never stops the build.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const OUT = "public/cloth.bin", LIVE = "https://little-one.freegamestore.online/cloth.bin";
const from = ["drape-bake", "drape", "cloth", "pose", "poses", "shape", "smooth", "tune"].map((f) => readFileSync(`src/world/${f}.ts`));
const mark = createHash("sha256").update(Buffer.concat([...from, readFileSync("public/body.bin")])).digest();
const good = (b) => b.length > 100_000 && b.subarray(0, 4).toString("latin1") === "DRAP" && b.subarray(-32).equals(mark);

try {
  if (existsSync(OUT) && good(readFileSync(OUT))) console.log("cloth: already there");
  else {
    let b;
    try {
      const r = await fetch(LIVE, { signal: AbortSignal.timeout(20_000) });
      if (r.ok) b = Buffer.from(await r.arrayBuffer());
    } catch {
      // It is made below.
    }
    if (b && good(b)) console.log("cloth: taken from the live game");
    else {
      const vite = await createServer({ configFile: false, logLevel: "error", server: { middlewareMode: true, ws: false }, appType: "custom", optimizeDeps: { noDiscovery: true } });
      const { bake, pack } = await vite.ssrLoadModule("/src/world/drape-bake.ts");
      const body = readFileSync("public/body.bin");
      const file = body.buffer.slice(body.byteOffset, body.byteOffset + body.length);
      b = Buffer.concat([pack(bake(file, console.log)), mark]);
      await vite.close();
    }
    writeFileSync(OUT, b);
    console.log(`cloth: ${b.length} bytes`);
  }
} catch (e) {
  console.log("cloth: left out,", e);
}
process.exit(0);
