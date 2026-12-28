import type { Step } from "../game/acts";
import { extraOf, needName, NEEDS, type Need } from "../game/ages";
import { letter, type Game, type View } from "../game/game";
import { ageOf } from "../game/sim";
import { Bar, Btn, Icon, type IconName } from "./bits";

const icon = (n: Need, age: number): IconName =>
  n === "food" ? (age < 0.5 ? "milk" : "food") : n === "rest" ? "sleep" : n === "clean" ? "bath" : n === "play" ? "play" : n === "love" ? (age < 3.4 ? "love" : "talk") : extraOf(age) === "nappy" ? "nappy" : extraOf(age) === "potty" ? "potty" : "school";

/** The six needs, the doctor, and everything else. */
export function Care({ game, open }: { game: Game; open: (o: "play" | "more") => void }) {
  const k = game.kid, age = ageOf(k);
  const sick = !!k.ill, due = !!k.due;
  const cell = "flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl border bg-panel px-2 transition-transform active:scale-[.97]";
  return (
    <div className="mx-auto grid h-[148px] w-full max-w-[560px] grid-cols-4 grid-rows-2 gap-1.5 landscape:h-auto landscape:grid-cols-2 landscape:grid-rows-[repeat(4,60px)] landscape:md:grid-rows-[repeat(4,84px)]">
      {NEEDS.map((n) => {
        const v = k.needs[n], name = needName(n, age), wait = n === "love" && !!k.event && k.eventAt >= 0 && age >= 3.4;
        return (
          <button key={n} type="button" onClick={() => (n === "play" && game.awake ? open("play") : game.care(n))} className={`${cell} ${game.awake && v < 25 ? "border-danger text-danger" : "border-line"} ${game.awake ? "" : "opacity-60"}`}>
            <span className="relative"><Icon name={icon(n, age)} size={24} />{wait && <span className="absolute -right-2 -top-1 h-2.5 w-2.5 rounded-full bg-accent" />}</span>
            <span className="whitespace-nowrap text-[13px] font-bold leading-tight">{name}</span>
            <Bar value={v} label={name} />
          </button>
        );
      })}
      <button type="button" onClick={() => game.care("doctor")} className={`${cell} ${sick ? "border-danger text-danger" : "border-line"} ${game.awake ? "" : "opacity-60"}`}>
        <span className="relative"><Icon name="doctor" size={24} />{(due || sick) && <span className={`absolute -right-2 -top-1 h-2.5 w-2.5 rounded-full ${sick ? "bg-danger" : "bg-accent"}`} />}</span>
        <span className="text-[13px] font-bold leading-tight">Doctor</span>
        <span className="text-[12px] font-semibold leading-none text-muted">{sick ? "Not well" : due ? "Check-up" : "Healthy"}</span>
      </button>
      <button type="button" onClick={() => open("more")} className={`${cell} border-line`}>
        <Icon name="more" size={24} />
        <span className="text-[13px] font-bold leading-tight">More</span>
        <span className="text-[12px] font-semibold leading-none text-muted">Album</span>
      </button>
    </div>
  );
}

const box = "mx-auto grid w-full max-w-[520px] grid-cols-1 gap-1.5";
function Options({ list, pick }: { list: { t: string }[]; pick: (i: number) => void }) {
  return (
    <div className="grid gap-1.5">
      {list.map((o, i) => <Btn key={o.t} className="text-left !font-semibold" onClick={() => pick(i)}>{o.t}</Btn>)}
    </div>
  );
}

const HINT: Partial<Record<Step["k"], string>> = { drag: "Drag it there with your finger and hold.", rock: "Slide your finger slowly from side to side." };

export function Doing({ game, view, plain }: { game: Game; view: Extract<View, { k: "act" }>; plain: (t: string) => string }) {
  const { act, i, reply } = view;
  const s = act.steps[i];
  if (!s) return null;
  const run = s.k === "drag" || s.k === "rock" || s.k === "watch" || s.k === "tap";
  return (
    <div className={`${box} ${run ? "min-h-[148px] content-start" : ""}`}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 truncate font-display text-[19px] font-bold leading-tight">{act.title}</h2>
        <span className="flex gap-1" aria-label={`Step ${i + 1} of ${act.steps.length}`} role="img">
          {act.steps.map((_, n) => <span key={n} className={`h-2 w-2 rounded-full ${n < i ? "bg-success" : n === i ? "bg-accent" : "bg-line"}`} />)}
        </span>
        <Btn look="quiet" className="-my-1 -mr-2 grid place-items-center !px-0" aria-label="Stop" onClick={() => game.stop()}><Icon name="close" size={20} /></Btn>
      </div>
      <p className="min-h-[38px] text-[15px] leading-tight" aria-live="polite">{reply ? reply.t : plain(s.say)}</p>
      {reply ? (
        <Btn look="main" onClick={() => game.next()}>{reply.ok ? "Go on" : "Try again"}</Btn>
      ) : s.k === "pick" ? (
        <Options list={s.opts} pick={(n) => game.answer(n)} />
      ) : s.k === "dial" ? (
        <div className="flex gap-1.5">
          <Btn className="text-[22px]" aria-label="Cooler" onClick={() => game.dial(-1)}>−</Btn>
          <output className="grid min-w-[72px] flex-1 place-items-center whitespace-nowrap rounded-xl bg-panel text-[20px] font-extrabold tabular-nums">{view.dial} {s.unit}</output>
          <Btn className="text-[22px]" aria-label="Warmer" onClick={() => game.dial(1)}>+</Btn>
          <Btn look="main" className="flex-1 whitespace-nowrap" onClick={() => game.test()}>Test it</Btn>
        </div>
      ) : (
        <>
          <Bar value={view.part * 100} label="How far you are" plain />
          {s.k !== "watch" && (
            <div className="flex items-center gap-2">
              <span className="flex-1 text-[13px] leading-tight text-muted">{HINT[s.k] ?? "Tap on the picture."}</span>
              <Btn disabled={game.helped} onClick={() => game.help()}>{game.helped ? "Helping…" : "Do it for me"}</Btn>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function Talking({ game, view, plain }: { game: Game; view: Extract<View, { k: "talk" }>; plain: (t: string) => string }) {
  const { talk, said } = view;
  return (
    <div className={box}>
      <h2 className="font-display text-[18px] font-bold leading-tight">{talk.title}</h2>
      <p className="text-[15px] leading-tight" aria-live="polite">{plain(said ? said.r : talk.say)}</p>
      {said ? <Btn look="main" onClick={() => game.onward()}>Go on</Btn> : <Options list={talk.opts} pick={(n) => game.answer(n)} />}
    </div>
  );
}

export function Story({ game, view, plain }: { game: Game; view: Extract<View, { k: "story" }>; plain: (t: string) => string }) {
  return (
    <div className={`${box} text-center`}>
      <p className="text-[13px] font-bold text-accent">A first time</p>
      <h2 className="font-display text-[21px] font-bold leading-tight">{plain(view.m.text)}</h2>
      <p className="text-[15px] leading-tight">{plain(view.m.note)}</p>
      <Btn look="main" onClick={() => game.onward()}>Keep the photo</Btn>
    </div>
  );
}

export function Letter({ game, album, again }: { game: Game; album: () => void; again: () => void }) {
  const lines = letter(game.kid);
  return (
    <div className={box}>
      <h2 className="font-display text-[20px] font-bold leading-tight">Eighteen today</h2>
      <div tabIndex={0} role="region" aria-label="A letter" className="grid max-h-[clamp(130px,30dvh,420px)] gap-1.5 overflow-y-auto overscroll-contain rounded-xl bg-panel p-3 text-[15px] leading-snug">
        {lines.map((l) => <p key={l}>{l}</p>)}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Btn onClick={album}>Open the album</Btn>
        <Btn onClick={() => game.onward()}>Stay a while</Btn>
        <Btn look="main" className="col-span-2" onClick={again}>Start again with a new baby</Btn>
      </div>
    </div>
  );
}
