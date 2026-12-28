// Makes public/body.bin, the 3D body that the game blends for every age. It is too big to keep in the repo as text.
// 1. A file that is already there is used as it is.
// 2. The live game's own file is reused when it is exactly the expected one.
// 3. Otherwise it is baked from the CC0 MakeHuman data, which comes inside the "anny" package on PyPI (pinned below).
// Without a body there is no game, so trouble here stops the build and the last good version stays online.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT = "public/body.bin", SIZE = 3353002;
const LIVE = "https://little-one.freegamestore.online/body.bin";
const WHEEL = "bad70bdc2be0dfa9880d60129c3a1339678f08f493184f637dc2825c3e27b8d2";
const good = (b) => b.length === SIZE && b.subarray(0, 4).toString("latin1") === "BABY";

if (existsSync(OUT) && good(readFileSync(OUT))) {
  console.log("body: already there");
  process.exit(0);
}
try {
  const r = await fetch(LIVE, { signal: AbortSignal.timeout(30_000) });
  const b = r.ok ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0);
  if (good(b)) {
    writeFileSync(OUT, b);
    console.log("body: taken from the live game");
    process.exit(0);
  }
} catch {
  // It is baked below.
}

const dir = join(tmpdir(), "little-one-body"), py = join(dir, "py", "bin", "python");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit", timeout: 8 * 60_000 });
run("python3", ["-m", "venv", join(dir, "py")]);
run(py, ["-m", "pip", "install", "-q", "numpy", "pillow", "trimesh", "embreex"]);
run(py, ["-m", "pip", "download", "-q", "--no-deps", "--only-binary", ":all:", "-d", dir, "anny==0.6.2"]);
const wheel = join(dir, "anny-0.6.2-py3-none-any.whl");
if (createHash("sha256").update(readFileSync(wheel)).digest("hex") !== WHEEL) throw new Error("body: the downloaded package is not the expected one");
run(py, ["-I", "-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);z.extractall(sys.argv[2],[n for n in z.namelist() if n.startswith(('anny/data/mpfb2/','anny/data/faceunits01/'))])", wheel, join(dir, "x")]);
run(py, ["-I", "scripts/bake-body.py", join(dir, "x", "anny", "data"), OUT]);
if (!good(readFileSync(OUT))) throw new Error("body: the baked file has an unexpected size");
