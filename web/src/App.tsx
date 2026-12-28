import { GameConfirm, GameShell, GameTopbar, useSound } from "@freegamestore/games";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ageShort, ageText } from "./game/ages";
import { RULES, ruleLines, SOURCES } from "./game/guides";
import { Life } from "./game/life";
import { ageOf } from "./game/sim";
import { Btn, Icon } from "./ui/bits";
import { Care, Doing, Letter, Story, Talking } from "./ui/panels";
import { AlbumSheet, ClothesSheet, GrowSheet, GuideSheet, Listen, MoreSheet, type Open, PlaySheet } from "./ui/sheets";
import { Start } from "./ui/start";

const SHEETS = { play: PlaySheet, more: MoreSheet, clothes: ClothesSheet, album: AlbumSheet, grow: GrowSheet, guide: GuideSheet };

function StartOver({ life, name }: { life: Life; name: string }) {
  const [ask, setAsk] = useState(false);
  return (
    <div className="grid justify-items-start gap-1.5">
      <p className="font-bold">Start over</p>
      <p>{name} and the album go away, and you choose a new child.</p>
      {ask ? (
        <div className="flex gap-2">
          <Btn className="!bg-danger !text-paper" onClick={() => { life.startOver(); }}>Yes, start over</Btn>
          <Btn onClick={() => setAsk(false)}>Keep {name}</Btn>
        </div>
      ) : <Btn onClick={() => setAsk(true)}>Start over</Btn>}
    </div>
  );
}

const Rules = ({ life }: { life: Life }) => (
  <div className="mx-auto grid max-w-[620px] gap-3 text-[16px] leading-snug">
    <Listen life={life} lines={ruleLines()} />
    {RULES.map(([head, text]) => <p key={head}><b>{head}:</b> {text}</p>)}
    {life.game && <StartOver life={life} name={life.game.kid.name} />}
    <p className="text-[13px] text-muted">{SOURCES}</p>
    <p>More free games at <a className="font-bold text-accent underline" href="https://freegamestore.online">freegamestore.online</a>.</p>
  </div>
);

const clock = (h: number) => { const t = Math.floor((h % 24) * 6) * 10; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

export default function App({ life: given }: { life?: Life } = {}) {
  const [life] = useState(() => given ?? new Life());
  useSyncExternalStore(life.subscribe, life.read);
  const g = life.phase === "play" ? life.game : null;
  useEffect(() => { document.title = g ? `${g.kid.name} | Little One` : "Little One"; }, [g]);
  return (
    <GameShell
      topbar={
        <GameTopbar
          key={g ? g.kid.seed : "new"}
          title={g ? g.kid.name : "Little One"}
          stats={g ? [{ label: "Age", value: ageShort(ageOf(g.kid)), accent: true }, { label: "Time", value: clock(g.kid.hour) }] : []}
          rules={<Rules life={life} />}
        />
      }
    >
      <Home life={life} />
    </GameShell>
  );
}

function Home({ life }: { life: Life }) {
  const area = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), panel = useRef<HTMLDivElement>(null);
  const { muted, toggle } = useSound();
  const [open, setOpen] = useState<Open | null>(null);
  const [again, setAgain] = useState(false);
  const g = life.phase === "play" ? life.game : null;
  const v = g?.view;

  useEffect(() => life.attach(canvas.current!), [life]);
  useEffect(() => life.audio.mute(muted), [life, muted]);
  useEffect(() => { life.held = !!open || again; }, [life, open, again]);
  // the child stays in the middle of what the buttons leave free
  useLayoutEffect(() => {
    const at = () => {
      const a = area.current!.getBoundingClientRect(), p = panel.current!.getBoundingClientRect();
      if (!a.width || !a.height) return;
      const wide = a.width > a.height;
      const s = open ? area.current!.querySelector("[role=dialog]")?.getBoundingClientRect() : null;
      const h = Math.max(p.height, s && !wide ? s.height : 0), w = Math.max(p.width, s && wide ? s.width : 0);
      life.free = wide ? { top: 0.08, bottom: 0.03, left: 0, right: Math.min(0.6, w / a.width) } : { top: 0.1, bottom: Math.min(0.66, h / a.height + 0.01), left: 0, right: 0 };
    };
    at();
    const o = new ResizeObserver(at);
    o.observe(area.current!); o.observe(panel.current!);
    return () => o.disconnect();
  }, [life, open, v?.k]);
  useEffect(() => { if (v && v.k !== "care") setOpen((o) => (o === "album" ? o : null)); }, [v]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const plain = (t: string) => (g ? t.replaceAll("{n}", g.kid.name) : t);
  const Panel = g && open ? SHEETS[open] : null;
  const float = "flex h-[52px] w-[52px] flex-col items-center justify-center rounded-2xl border border-line bg-paper text-[12px] font-bold leading-tight shadow-md";
  return (
    <div ref={area} id="stage" className="relative h-full w-full overflow-hidden bg-paper text-ink">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none" role="img" aria-label={g ? `${g.kid.name}, ${ageText(ageOf(g.kid))} old` : "A baby in your arms"} />
      {life.flat && <p className="pointer-events-none absolute left-0 right-0 top-[84px] grid justify-items-center gap-2 px-6 text-center text-[15px] text-muted landscape:right-[276px]"><span className="[@media(max-height:620px)]:hidden"><Icon name="love" size={64} /></span><span className="text-[19px] font-bold text-ink">{g ? `${g.kid.name} ${life.flat.looks}` : "Your baby is waiting"}</span>This device can't show the 3D picture. You can still play: tap, hold and drag right here.</p>}
      <div className="pointer-events-none absolute left-2 right-[66px] top-2 flex justify-center landscape:right-[342px]" aria-live="polite">
        {g?.line && v?.k === "care" && !open && <p className="max-w-[380px] rounded-2xl border border-line bg-paper px-4 py-2 text-center text-[15px] font-semibold leading-tight shadow-lg">{g.line}</p>}
      </div>
      {!open && life.phase !== "loading" && (
        <div className="absolute right-2 top-2 grid gap-1.5 landscape:right-[284px]">
          {g && v?.k === "care" && <button type="button" onClick={() => setOpen("guide")} className={float}><Icon name="book" size={20} />Guide</button>}
          {muted && <button type="button" onClick={() => { toggle(); life.audio.mute(false); life.voice.wake(); }} className={float}><Icon name="sound" size={20} />Sound</button>}
        </div>
      )}
      <div ref={panel} className="absolute inset-x-0 bottom-0 max-h-[72%] overflow-y-auto border-t border-line bg-paper p-2 landscape:inset-y-0 landscape:left-auto landscape:grid landscape:max-h-none landscape:w-[276px] landscape:[align-content:safe_center] landscape:border-l landscape:border-t-0">
        {life.phase === "loading" ? (
          <div className="mx-auto grid w-full max-w-[420px] gap-2 py-6 text-center" role="status">
            <p className="text-[16px] font-bold">Getting the room ready…</p>
            {/* dynamic: how much has arrived */}
            <span className="block h-[6px] overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-accent" style={{ width: `${Math.round(life.got * 100)}%` }} /></span>
          </div>
        ) : life.phase === "failed" ? (
          <div className="grid justify-items-center gap-2 py-4 text-center"><p className="text-[16px] font-bold">{life.why}</p><Btn look="main" onClick={() => location.reload()}>Try again</Btn></div>
        ) : !g || !v ? <Start life={life} />
          : v.k === "act" ? <Doing game={g} view={v} plain={plain} />
          : v.k === "talk" ? <Talking game={g} view={v} plain={plain} />
          : v.k === "story" ? <Story game={g} view={v} plain={plain} />
          : v.k === "end" ? <Letter game={g} album={() => setOpen("album")} again={() => setAgain(true)} />
          : <Care game={g} open={setOpen} />}
      </div>
      {Panel && <Panel life={life} game={g!} onClose={() => setOpen(null)} open={setOpen} />}
      <GameConfirm open={again} title="Start again?" message={`${g?.kid.name ?? "Your child"} and the album go away, and a new baby comes home.`} confirmLabel="Start again" cancelLabel="Not yet" variant="danger" onCancel={() => setAgain(false)} onConfirm={() => { setAgain(false); setOpen(null); life.startOver(); }} />
    </div>
  );
}
