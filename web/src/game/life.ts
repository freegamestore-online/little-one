import * as THREE from "three";
import { kit } from "../world/child";
import { parse } from "../world/shape";
import { World, type Part } from "../world/world";
import { Audio } from "./audio";
import { Game } from "./game";
import { load, save, forget } from "./save";
import { Scene } from "./scene";
import type { Kid } from "./sim";
import { Voice } from "./voice";

export type Phase = "loading" | "failed" | "choose" | "play";
export interface Free { top: number; bottom: number; left: number; right: number }

/** Holds the picture, the sound and the game together, and passes the fingers on. */
export class Life {
  phase: Phase = "loading";
  why = "";
  got = 0; // how much has arrived, 0..1
  game: Game | null = null;
  voice = new Voice();
  audio = new Audio(this.voice);
  version = 0;
  private hears = new Set<() => void>();
  private gl: THREE.WebGLRenderer | null = null;
  world: World | null = null;
  scene: Scene | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private raf = 0;
  private last = 0;
  private saveAt = 10;
  private ratio = 1;
  private slow = 0;
  private quick = 0;
  private fingers = new Map<number, { x: number; y: number; x0: number; y0: number; t: number; moved: number }>();
  private moving = 0;
  private spread = 0;
  /** While something is in front of the game it waits. */
  held = false;

  subscribe = (f: () => void) => { this.hears.add(f); return () => void this.hears.delete(f); };
  read = () => this.version;
  tell = () => { this.version++; for (const f of this.hears) f(); };

  attach(canvas: HTMLCanvasElement): () => void {
    this.canvas = canvas;
    const size = new ResizeObserver(() => this.resize());
    size.observe(canvas);
    const down = (e: PointerEvent) => this.down(e), move = (e: PointerEvent) => this.move(e), up = (e: PointerEvent) => this.up(e);
    const wheel = (e: WheelEvent) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); };
    const hide = () => { this.keep(); if (document.hidden) this.audio.rest(true); else { this.last = 0; this.audio.rest(false); } };
    const lost = (e: Event) => { e.preventDefault(); this.keep(); };
    const back = () => location.reload();
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", back);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    let gone = false;
    void this.open(() => gone);
    return () => {
      gone = true;
      cancelAnimationFrame(this.raf);
      size.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", back);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", hide);
    };
  }

  private async open(gone: () => boolean) {
    if (this.world) { this.raf = requestAnimationFrame(this.frame); return; }
    try {
      const body = await fetchBody((k) => { this.got = k; this.tell(); });
      if (gone()) return;
      const phone = Math.min(screen.width, screen.height) < 600;
      this.ratio = Math.min(window.devicePixelRatio || 1, phone ? 2 : 1.75);
      const gl = (this.gl = new THREE.WebGLRenderer({ canvas: this.canvas!, antialias: true, powerPreference: "high-performance" }));
      gl.setPixelRatio(this.ratio);
      this.world = new World(gl, kit(parse(body)), !phone);
      this.scene = new Scene(this.world);
      this.scene.voice = () => this.audio.level();
      this.scene.photo = this.snap;
      void this.voice.load();
      this.free = this.free;
      this.resize();
      const was = load();
      if (was) this.start(was.kid, false, Math.max(0, (Date.now() - was.at) / 1000));
      else { this.phase = "choose"; this.tell(); }
      this.raf = requestAnimationFrame(this.frame);
    } catch (e) {
      this.phase = "failed";
      this.why = e instanceof Error && /webgl/i.test(e.message) ? "This device can't show the 3D picture." : "The game could not load. Check your internet and try again.";
      this.tell();
    }
  }

  private space: Free = { top: 0.1, bottom: 0.3, left: 0, right: 0 };
  /** The part of the screen that the controls leave free. */
  set free(f: Free) { this.space = f; if (this.world) this.world.clear = { ...f }; }
  get free() { return this.space; }

  /** Shows a child before the game has begun. */
  preview(k: Kid) {
    const s = this.scene;
    if (!s) return;
    s.body(k, "day");
    const a = k.step;
    s.go(a < 13 ? "nest" : "stand", a < 13 ? "held" : a < 18 ? "toddle" : "stand", true);
    s.feel(a < 2 ? "calm" : "smile", 0.5);
    s.light(10, 0);
  }

  start(kid: Kid, fresh: boolean, away = 0) {
    this.voice.name = kid.name;
    this.game = new Game(kid, this.scene!, this.audio);
    this.game.subscribe(this.tell);
    this.phase = "play";
    this.game.begin(fresh, away);
    this.keep();
    this.tell();
  }
  startOver() {
    forget();
    this.audio.cry(0, 0);
    this.audio.hum(false);
    this.voice.stop();
    this.game = null;
    this.scene?.tool(null, null);
    this.phase = "choose";
    this.tell();
  }
  keep() { if (this.game) { this.game.kid.seen = Date.now(); save(this.game.kid); } }

  resize() {
    const c = this.canvas;
    if (!c || !this.gl || !this.world || !c.clientWidth || !c.clientHeight) return;
    this.gl.setPixelRatio(this.ratio);
    this.gl.setSize(c.clientWidth, c.clientHeight, false);
    this.world.resize(c.clientWidth, c.clientHeight);
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const gap = this.last ? (now - this.last) / 1000 : 0.016;
    this.last = now;
    if (!this.world?.actor || !this.scene || document.hidden) return;
    const dt = Math.min(0.1, gap);
    this.pace(gap);
    const g = this.game;
    this.moving = Math.max(0, this.moving - dt);
    this.scene.auto = !!g?.helped;
    if (g && !this.held) {
      g.drag(dt, this.scene.on, this.moving > 0);
      if (this.moving > 0 && this.fingers.size) g.rock(dt);
      g.tick(dt);
      if ((this.saveAt -= dt) <= 0) { this.saveAt = 10; this.keep(); }
    }
    this.audio.tick(dt);
    this.scene.update(dt);
    this.world.update(dt);
    this.world.draw();
  };

  /** Slower devices get a slightly softer picture, so that it keeps moving smoothly. */
  private pace(gap: number) {
    if (gap > 0.5) return;
    if (gap > 0.03) this.slow++; else if (gap < 0.02) this.quick++;
    if (this.slow + this.quick < 90) return;
    if (this.slow > 55 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio * 0.82); this.resize(); }
    this.slow = this.quick = 0;
  }

  // ---------------------------------------------------------------- fingers
  private at(e: PointerEvent) { const r = this.canvas!.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
  private get kind() { const v = this.game?.view; return v?.k === "act" && !v.ended ? v.act.steps[v.i]?.k : undefined; }

  private down(e: PointerEvent) {
    this.audio.wake();
    this.canvas!.setPointerCapture?.(e.pointerId);
    const p = this.at(e);
    this.fingers.set(e.pointerId, { ...p, x0: p.x, y0: p.y, t: performance.now(), moved: 0 });
    this.spread = 0;
    if (!this.world?.actor || this.fingers.size > 1 || this.held) return;
    const k = this.kind;
    if (k === "drag") this.scene!.finger = p;
    if (k === "tap") this.game!.tap(this.part(p));
  }
  private move(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId);
    if (!f || !this.world) return;
    const p = this.at(e), dx = p.x - f.x, dy = p.y - f.y, aspect = this.world.camera.aspect;
    const far = Math.hypot(dx * aspect, dy);
    f.x = p.x; f.y = p.y; f.moved += far;
    if (far > 0.0015) this.moving = 0.16;
    if (this.fingers.size === 2) {
      const [a, b] = [...this.fingers.values()], d = Math.hypot((a!.x - b!.x) * aspect, a!.y - b!.y);
      if (this.spread) this.zoom(this.spread / Math.max(0.01, d));
      this.spread = d;
      return;
    }
    const k = this.kind;
    if (k === "drag") { this.scene!.finger = p; return; }
    if (k === "rock" || k === "tap") return;
    const o = this.world.orbit, wide = this.world.place === "garden" ? 1.2 : 0.75;
    o.x = Math.max(-wide, Math.min(wide, o.x - dx * aspect * 2.4));
    o.y = Math.max(-0.35, Math.min(0.6, o.y + dy * 1.8));
  }
  private up(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId);
    this.fingers.delete(e.pointerId);
    this.spread = 0;
    if (!f || !this.world?.actor || this.held) return;
    if (this.scene) this.scene.finger = null;
    if (e.type === "pointerup" && f.moved < 0.02 && performance.now() - f.t < 450 && !this.kind && this.game?.view.k === "care") this.game.tap(this.part(f));
  }
  private zoom(k: number) { const o = this.world?.orbit; if (o) o.zoom = Math.max(0.55, Math.min(1.35, o.zoom * k)); }
  private part(p: { x: number; y: number }): Part { return this.world!.touch(p.x, p.y); }

  /** A small picture for the album, without the part behind the buttons. */
  snap = (): string | undefined => {
    const c = this.canvas, w = this.world;
    if (!c || !w) return undefined;
    try {
      w.draw();
      const f = this.space, sx = f.left * c.width, sw = (1 - f.left - f.right) * c.width, sy = f.top * c.height, sh = (1 - f.top - f.bottom) * c.height;
      const s = Math.min(sw, sh), o = document.createElement("canvas");
      o.width = o.height = 240;
      o.getContext("2d")!.drawImage(c, sx + (sw - s) / 2, sy + (sh - s) / 2, s, s, 0, 0, 240, 240);
      const d = o.toDataURL("image/jpeg", 0.8);
      return d.length > 900 ? d : undefined;
    } catch { return undefined; }
  };
}

/** The body, with news about how much has come. */
async function fetchBody(on: (k: number) => void): Promise<ArrayBuffer> {
  // the try-out page can only carry text beside it, so there the same bytes come written as letters
  const r = await fetch(`${import.meta.env.BASE_URL}${__TRYOUT__ ? "body.txt" : "body.bin"}`);
  if (!r.ok) throw new Error("not found");
  const all = __TRYOUT__ ? 4470672 : 3353002;
  if (!r.body) return plain(await r.arrayBuffer());
  const out = new Uint8Array(all + 16), read = r.body.getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await read.read();
    if (done) break;
    if (n + value.length > out.length) throw new Error("wrong size");
    out.set(value, n); n += value.length;
    on(n / all);
  }
  if (n < 1000) throw new Error("empty");
  return plain(out.buffer.slice(0, n));
}
function plain(b: ArrayBuffer): ArrayBuffer {
  if (!__TRYOUT__) return b;
  const t = atob(new TextDecoder().decode(b).trim()), out = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i);
  return out.buffer;
}
