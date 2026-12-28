import { clipOf, spoken } from "./lines";

export interface Talk { list: string[] | null; line: string }

/** Reads the guides and the steps aloud: a recorded voice where there is one, and the device's own voice otherwise. */
export class Voice {
  muted = true;
  name = "";
  now: Talk = { list: null, line: "" };
  private el: HTMLAudioElement | null = null;
  private have: Set<string> | null = null;
  private hears = new Set<() => void>();
  private turn = 0;

  subscribe = (f: () => void) => { this.hears.add(f); return () => void this.hears.delete(f); };
  read = () => this.now;
  private tell(t: Talk) { this.now = t; for (const f of this.hears) f(); }

  /** The list of recordings is made when the store builds the game. */
  async load() {
    if (__TRYOUT__) return;
    try { const r = await fetch("/voice/list.json"); if (r.ok) this.have = new Set((await r.json()) as string[]); } catch { /* the device's voice then */ }
  }
  /** iPhones only let sound start from a touch. */
  wake() {
    if (this.el) return;
    try { this.el = new window.Audio(); this.el.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA="; void this.el.play().catch(() => undefined); } catch { this.el = null; }
  }
  say(text: string) {
    this.stop();
    if (!this.muted) void this.one(text, this.turn);
  }
  /** Reads several lines, one after the other, and shows which one is being read. */
  async play(list: string[]) {
    this.stop();
    const t = this.turn;
    for (const line of list) {
      this.tell({ list, line });
      await this.one(line, t);
      if (t !== this.turn) return;
      await new Promise((r) => setTimeout(r, 280));
      if (t !== this.turn) return;
    }
    this.tell({ list: null, line: "" });
  }
  stop() {
    this.turn++;
    this.el?.pause();
    try { window.speechSynthesis?.cancel(); } catch { /* no speech on this device */ }
    if (this.now.list) this.tell({ list: null, line: "" });
  }
  private async one(text: string, turn: number): Promise<void> {
    const words = spoken(text, this.name), id = clipOf(words);
    if (this.have?.has(id)) {
      const clip = await this.clip(id);
      if (turn !== this.turn) return;
      if (clip) {
        const el = (this.el ??= new window.Audio());
        const ok = await new Promise<boolean>((done) => {
          el.onended = el.onpause = () => done(true);
          el.onerror = () => done(false);
          el.src = clip;
          el.play().catch(() => done(false));
        });
        URL.revokeObjectURL(clip);
        if (ok || turn !== this.turn) return;
      }
    }
    await this.device(words);
  }
  /** Fetched whole, so that it can be kept for when there's no internet. */
  private async clip(id: string): Promise<string | null> {
    try { const r = await fetch(`/voice/${id}.mp3`); return r.ok ? URL.createObjectURL(await r.blob()) : null; } catch { return null; }
  }
  private device(words: string): Promise<void> {
    return new Promise((done) => {
      // some devices never say that they have finished
      const late = setTimeout(done, 2500 + words.length * 110);
      const end = () => { clearTimeout(late); done(); };
      try {
        const s = window.speechSynthesis;
        if (!s) return;
        const u = new SpeechSynthesisUtterance(words);
        const all = s.getVoices().filter((v) => v.lang.startsWith("en"));
        const nice = /natural|premium|enhanced|samantha|karen|moira|serena|google uk english female|libby|sonia|natasha/i;
        u.voice = all.find((v) => nice.test(v.name)) ?? all[0] ?? null;
        u.lang = u.voice?.lang ?? "en-AU";
        u.rate = 0.95;
        u.onend = u.onerror = end;
        s.speak(u);
      } catch { end(); }
    });
  }
}
