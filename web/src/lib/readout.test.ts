import { clips } from "../game/readout";
import { clipOf, spoken } from "../game/lines";
import { game, grow, careful } from "../test/standin";

test("every line the game reads aloud is on the list of recordings", () => {
  const list = clips(), have = new Set(list.map((c) => c.id));
  expect(have.size).toBe(list.length);
  const miss = new Set<string>();
  for (let round = 0; round < 6; round++) {
    const g = game(); const snd = (g as unknown as { snd: { say(t: string): void } }).snd, old = snd.say.bind(snd);
    snd.say = (t: string) => { old(t); const w = spoken(t, g.kid.name); if (!have.has(clipOf(w))) miss.add(w); };
    g.begin(true); grow(g, round % 2 ? careful : () => {});
  }
  console.info(list.length, list.reduce((n, c) => n + c.text.length, 0), [...miss].slice(0, 20));
  expect([...miss]).toEqual([]);
}, 60000);
