import { useEffect, useMemo, useState } from "react";
import { CHAPTERS } from "../game/ages";
import type { Life } from "../game/life";
import { EYES, HAIRS, SKINS } from "../game/scene";
import { born, type Who } from "../game/sim";
import { Btn, Choice, Colours, Icon, Sheet } from "./bits";

const NAMES: Record<Who, string[]> = {
  girl: ["Mia", "Zoe", "Anya", "Leila", "Ruby", "Noa", "Grace", "Isla", "Priya", "Elena"],
  boy: ["Leo", "Max", "Kofi", "Theo", "Arlo", "Omar", "Finn", "Ravi", "Luca", "Hugo"],
  child: ["Robin", "Sasha", "Kai", "Remy", "Sunny", "Ari", "Jules", "Sky", "Milo", "Quinn"],
};
const SKIN_SHOW = ["#f3cfb8", "#e6b794", "#cf9a72", "#ad764f", "#80513a", "#4f3024"];
const SKIN_NAMES = ["Very fair", "Fair", "Light brown", "Brown", "Dark brown", "Very dark"];
const EYE_NAMES = ["Blue eyes", "Green eyes", "Amber eyes", "Brown eyes", "Dark brown eyes"];
const HAIR_NAMES = ["Blond", "Light brown", "Red", "Brown", "Dark brown", "Black"];
const roll = (n: number) => Math.floor(Math.random() * n);

/** Who is coming home. The child behind it changes along. */
export function Start({ life }: { life: Life }) {
  const [who, setWho] = useState<Who>(() => (["girl", "boy"] as const)[roll(2)]!);
  const [name, setName] = useState(() => NAMES[who][roll(10)]!);
  const [own, setOwn] = useState(false);
  const [skin, setSkin] = useState(() => 1 + roll(3));
  const [eyes, setEyes] = useState(() => 2 + roll(2));
  const [hair, setHair] = useState(() => 3 + roll(2));
  const [tab, setTab] = useState<"skin" | "eyes" | "hair">("skin");
  const [from, setFrom] = useState(0);
  const [open, setOpen] = useState(false);
  const [seed] = useState(() => roll(1e9));
  const chapter = CHAPTERS[from]!;
  const kid = useMemo(() => born({ name: "x", who, skin, eyes, hairColor: hair, step: chapter.from, seed }), [who, skin, eyes, hair, chapter, seed]);
  useEffect(() => life.preview(kid), [life, kid]);

  const sex = (w: Who) => { setWho(w); if (!own) setName(NAMES[w][roll(10)]!); };
  const go = () => life.start(born({ name, who, skin, eyes, hairColor: hair, step: chapter.from, seed }), true);
  return (
    <>
      <div className="mx-auto grid w-full max-w-[460px] grid-cols-1 gap-1.5 landscape:max-md:gap-1">
        <h1 className="font-display text-[20px] font-bold leading-tight">Who is coming home?</h1>
        <Choice label="Girl, boy or child" list={[["girl", "Girl"], ["boy", "Boy"], ["child", "Child"]]} at={who} pick={sex} />
        <div className="flex gap-1.5">
          <input aria-label="Name" value={name} maxLength={14} autoComplete="off" spellCheck={false} onChange={(e) => { setName(e.target.value); setOwn(true); }} className="min-h-[44px] min-w-0 flex-1 select-text rounded-xl border border-line bg-panel px-3 text-[17px] font-bold" />
          <Btn className="whitespace-nowrap" onClick={() => { setName(NAMES[who][roll(10)]!); setOwn(false); }}>Another name</Btn>
        </div>
        <Choice label="What to change" list={[["skin", "Skin"], ["eyes", "Eyes"], ["hair", "Hair"]]} at={tab} pick={setTab} />
        {tab === "skin" && <Colours label="Skin" list={SKINS.map((_, i) => ({ color: SKIN_SHOW[i]!, name: SKIN_NAMES[i]! }))} at={skin} pick={setSkin} />}
        {tab === "eyes" && <Colours label="Eyes" list={EYES.map((e, i) => ({ color: e[0], second: e[1], name: EYE_NAMES[i]! }))} at={eyes} pick={setEyes} />}
        {tab === "hair" && <Colours label="Hair" list={HAIRS.map((color, i) => ({ color, name: HAIR_NAMES[i]! }))} at={hair} pick={setHair} />}
        <div className="flex gap-1.5">
          <Btn className="flex-1" onClick={() => setOpen(true)}>Start as: {chapter.name}</Btn>
          <Btn look="main" className="flex-1 text-[17px]" onClick={go}>Begin</Btn>
        </div>
      </div>
      {open && (
        <Sheet title="Where to start?" onClose={() => setOpen(false)}>
          <div className="grid min-h-0 gap-1.5 overflow-y-auto">
            {CHAPTERS.map((c, i) => (
              <button key={c.id} type="button" aria-pressed={i === from} onClick={() => { setFrom(i); setOpen(false); }} className={`flex min-h-[52px] items-center gap-2 rounded-xl border-2 bg-panel px-3 py-1.5 text-left text-[14px] leading-tight ${i === from ? "border-accent" : "border-line"}`}>
                <span className="flex-1"><b className="block text-[16px]">{c.name}</b>{c.about}</span>
                {i === from && <span className="text-accent"><Icon name="love" size={20} /></span>}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
