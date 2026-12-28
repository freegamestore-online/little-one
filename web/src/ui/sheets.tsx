import { useSound } from "@freegamestore/games";
import { useState, useSyncExternalStore } from "react";
import { gamesFor } from "../game/acts";
import { ageText, chapterOf, CHAPTERS, sleepHours, STEPS, type Chapter } from "../game/ages";
import type { Game } from "../game/game";
import { GUIDES, SOURCES, type Topic, TOPICS } from "../game/guides";
import type { Life } from "../game/life";
import { ageOf, character, type Habit } from "../game/sim";
import type { Taste } from "../world/wear";
import { Bar, Btn, Choice, Colours, Icon, type IconName, Sheet } from "./bits";

export type Open = "play" | "more" | "clothes" | "album" | "grow" | "guide";
interface P { life: Life; game: Game; onClose: () => void; open: (o: Open) => void }

export function PlaySheet({ game, onClose }: P) {
  const age = ageOf(game.kid);
  return (
    <Sheet title={age < 12 ? "What shall we play?" : "What shall we do?"} onClose={onClose}>
      <div className="grid min-h-0 grid-cols-2 gap-1.5 overflow-y-auto">
        {gamesFor(age).map((g) => <Btn key={g.id} className="min-h-[52px]" onClick={() => { onClose(); game.play(g.id); }}>{g.name}</Btn>)}
      </div>
    </Sheet>
  );
}

export function MoreSheet({ game, onClose, open }: P) {
  const list: [IconName, string, string, () => void][] = [
    ["shirt", "Clothes and hair", "Pick what to wear", () => open("clothes")],
    ["album", "Photo album", game.kid.photos.length === 1 ? "1 picture" : `${game.kid.photos.length} pictures`, () => open("album")],
    ["grow", "Growing up", "Who your child is becoming", () => open("grow")],
    ["help", "Ask Grandma", "Skip ahead to tomorrow morning", () => { onClose(); game.grandma(); }],
  ];
  return (
    <Sheet title="More" onClose={onClose}>
      <div className="grid min-h-0 gap-1.5 overflow-y-auto">
        {list.map(([i, t, about, go]) => (
          <button key={t} type="button" onClick={go} className="flex min-h-[52px] items-center gap-3 rounded-xl border border-line bg-panel px-3 py-1 text-left active:scale-[.99]">
            <span className="text-accent"><Icon name={i} /></span>
            <span className="text-[14px] leading-tight"><b className="block text-[16px]">{t}</b>{about}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

const CLOTH = [["#6f97ad", "Blue"], ["#8fae93", "Green"], ["#d6a04f", "Yellow"], ["#c77b62", "Rust"], ["#b98aa0", "Rose"], ["#7f76a5", "Violet"], ["#4a5568", "Slate"]] as const;
export function ClothesSheet({ game, onClose }: P) {
  const k = game.kid, t = k.taste, age = ageOf(k);
  const set = (n: Partial<Taste>) => { Object.assign(t, n); game.restyle(); };
  const at = (c: string) => CLOTH.findIndex((x) => x[0] === c);
  const dots = CLOTH.map(([color, name]) => ({ color, name }));
  return (
    <Sheet title="Clothes and hair" onClose={onClose}>
      <div className="grid min-h-0 gap-1 overflow-y-auto text-[14px] font-bold">
        <span>Main colour</span>
        <Colours label="Main colour" list={dots} at={at(t.main)} pick={(i) => set({ main: CLOTH[i]![0] })} />
        <span>Second colour</span>
        <Colours label="Second colour" list={dots} at={at(t.second)} pick={(i) => set({ second: CLOTH[i]![0] })} />
        {age < 11 && <Choice label="Pattern" list={[[0, "Plain"], [1, "Stripes"], [2, "Dots"], [3, "Stars"]]} at={t.pattern} pick={(pattern) => set({ pattern: pattern as Taste["pattern"] })} />}
        {age >= 1.4 ? <Choice label="Hair" list={[[0, "Short"], [1, "Long"], [2, "Tied"], [3, "Curls"]]} at={t.hair % 4} pick={(hair) => set({ hair })} /> : <p className="py-2 font-normal text-muted">There isn't enough hair to cut yet.</p>}
      </div>
    </Sheet>
  );
}

export function AlbumSheet({ game, onClose }: P) {
  const list = [...game.kid.photos].reverse();
  const [at, setAt] = useState<number | null>(null);
  const one = at === null ? null : list[at];
  return (
    <Sheet title="Photo album" onClose={onClose}>
      <div className="h-[330px] min-h-0 overflow-y-auto overscroll-contain landscape:h-auto landscape:flex-1" tabIndex={0} role="region" aria-label="Pictures">
        {one ? (
          <div className="grid justify-items-center gap-1.5 text-center">
            {one.pic && <img src={one.pic} alt={one.text} className="aspect-square w-[210px] rounded-xl border border-line" />}
            <p className="text-[16px] font-bold leading-tight">{one.text}</p>
            <p className="text-[14px] text-muted">{ageText(STEPS[one.step]!)}</p>
            <Btn onClick={() => setAt(null)}>All pictures</Btn>
          </div>
        ) : list.length ? (
          <div className="grid grid-cols-3 gap-1.5">
            {list.map((p, i) => (
              <button key={`${p.step}${p.text}`} type="button" onClick={() => setAt(i)} className="rounded-xl border border-line bg-panel p-1 text-[12px] font-bold leading-tight">
                {p.pic ? <img src={p.pic} alt="" className="mb-1 aspect-square w-full rounded-lg" /> : <span className="mb-1 grid aspect-square place-items-center text-muted"><Icon name="album" /></span>}
                <span className="line-clamp-2">{p.text}</span>
              </button>
            ))}
          </div>
        ) : <p className="py-3 text-[15px]">The first pictures come with the first times: the first smile, the first step, the first day at school.</p>}
      </div>
    </Sheet>
  );
}

const HABITS: [Habit, string][] = [["sleep", "Sleeps well"], ["food", "Eats all sorts"], ["active", "Loves to move"], ["learn", "Curious"], ["kind", "Kind"], ["brave", "Brave"], ["tidy", "Looks after things"], ["screens", "Can switch off"]];
export function GrowSheet({ game, onClose }: P) {
  const k = game.kid, age = ageOf(k), c = character(k);
  return (
    <Sheet title={`${k.name}, ${ageText(age)}`} onClose={onClose}>
      <div className="grid min-h-0 gap-2 overflow-y-auto text-[14px]" tabIndex={0} role="region" aria-label="Growing up">
        <p className="text-[15px] leading-tight">{age < 1 ? "Still finding out who this is. So far:" : "Turning into someone"} <b>{c.join(", ")}</b>.</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          <label className="col-span-2 grid gap-1 font-bold">Trust in you<Bar value={k.trust} label="Trust in you" plain /></label>
          {HABITS.map(([h, t]) => <label key={h} className="grid gap-1">{t}<Bar value={k.habits[h]} label={t} plain /></label>)}
        </div>
        <p className="text-muted">Sleep at this age: {sleepHours(age)} hours in a day and night.</p>
      </div>
    </Sheet>
  );
}

const PICTURE: Record<Topic, IconName> = { food: "food", sleep: "sleep", daily: "nappy", wash: "bath", feelings: "love", play: "play", health: "doctor" };
const lit = (on: boolean) => (on ? "rounded-lg bg-panel outline-2 outline-offset-2 outline-accent" : "");

/** Reads its lines aloud, or stops. It turns the sound on when it's off, since that's what the press asks for. */
export function Listen({ life, lines }: { life: Life; lines: string[] }) {
  const { muted, toggle } = useSound();
  const talk = useSyncExternalStore(life.voice.subscribe, life.voice.read);
  const mine = talk.list?.join() === lines.join();
  const press = () => {
    if (mine) return life.voice.stop();
    if (muted) toggle();
    life.audio.mute(false);
    life.voice.wake();
    void life.voice.play(lines);
  };
  return (
    <button type="button" onClick={press} className={`flex min-h-[44px] w-fit items-center gap-2 rounded-xl px-4 text-[16px] font-bold text-paper ${mine ? "bg-danger" : "bg-accent"}`}>
      <Icon name={mine ? "close" : "sound"} size={22} />{mine ? "Stop" : "Read it to me"}
    </button>
  );
}

/** What to expect at each age, and what to do. */
export function GuideSheet({ life, game, onClose }: P) {
  const [chapter, setChapter] = useState<Chapter>(chapterOf(ageOf(game.kid)));
  const [topic, setTopic] = useState<Topic>("food");
  const lines = GUIDES[chapter][topic];
  const talk = useSyncExternalStore(life.voice.subscribe, life.voice.read);
  return (
    <Sheet title="What to expect" wide onClose={() => { life.voice.stop(); onClose(); }}>
      <div className="flex min-h-0 flex-col landscape:flex-1 landscape:flex-row landscape:gap-3">
      <div className="grid shrink-0 content-start gap-1.5 landscape:w-[256px]">
        <div role="group" aria-label="Age" className="flex gap-0.5 rounded-xl bg-panel p-0.5 landscape:flex-wrap">
          {CHAPTERS.map((c) => <button key={c.id} type="button" aria-pressed={c.id === chapter} onClick={() => setChapter(c.id)} className={`min-h-[44px] min-w-[44px] flex-auto rounded-lg px-0.5 text-[12px] font-bold ${c.id === chapter ? "bg-accent text-paper" : ""}`}>{c.id === "teen" ? "Teen" : c.name}</button>)}
        </div>
        <div role="group" aria-label="Pages" className="grid grid-cols-7 gap-0.5 landscape:grid-cols-4">
          {TOPICS.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === topic} onClick={() => setTopic(t.id)} className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg text-[11px] font-bold leading-tight ${t.id === topic ? "bg-panel text-accent outline-2 outline-accent" : ""}`}>
              <Icon name={PICTURE[t.id]} size={20} />{t.label}
            </button>
          ))}
        </div>
      </div>
      <div key={chapter + topic} className="mt-2 grid h-[236px] min-h-0 content-start landscape:mt-0 gap-1.5 overflow-y-auto overscroll-contain text-[15px] leading-snug landscape:h-auto landscape:flex-1" tabIndex={0} role="region" aria-label={TOPICS.find((t) => t.id === topic)!.label}>
        <Listen life={life} lines={lines} />
        <ul className="grid gap-1.5">
          {lines.map((l) => <li key={l} className={`flex gap-2 ${lit(talk.line === l)}`}><span aria-hidden="true" className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-accent" />{l}</li>)}
        </ul>
        {topic === "health" && <p className="text-[13px] text-muted">{SOURCES}</p>}
      </div>
      </div>
    </Sheet>
  );
}
