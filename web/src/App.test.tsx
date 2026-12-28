import { fireEvent, render, screen, within } from "@testing-library/react";
import App from "./App";
import { GAMES, MILESTONES } from "./game/acts";
import { LAST } from "./game/ages";
import { Life } from "./game/life";
import { forget } from "./game/save";
import { kid, stage } from "./test/standin";

beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  HTMLCanvasElement.prototype.setPointerCapture = () => {};
});
beforeEach(() => forget());

/** The game without its picture. */
function flat() {
  const life = new Life();
  life.attach = () => () => {};
  life.preview = () => {};
  life.scene = stage() as unknown as Life["scene"];
  life.phase = "choose";
  return life;
}
const at = (step: number) => {
  const life = flat(), k = kid({ step });
  k.done = MILESTONES.map((m) => m.id); k.event = null; k.eventAt = 0; k.finished = false;
  if (step < LAST) life.start(k, false);
  return { life, k };
};
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

test("choosing a child and beginning", () => {
  const life = flat();
  render(<App life={life} />);
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Noor" } });
  press("Girl");
  expect(screen.getByLabelText("Name")).toHaveValue("Noor");
  press("Eyes"); press("Green eyes"); press("Hair"); press("Black");
  press(/Start as/); press(/^Toddler/); press("Begin");
  expect(life.game!.kid).toMatchObject({ name: "Noor", who: "girl", eyes: 1, hairColor: 5 });
  expect(life.game!.age).toBeGreaterThan(0.9);
  expect(screen.getByText("Noor")).toBeInTheDocument();
});

test("feeding a newborn from the first press to the last", () => {
  const { life, k } = at(1);
  k.needs.food = 20; k.asleep = "no";
  render(<App life={life} />);
  press(/Milk|Feed|Food/);
  expect(life.game!.view.k).toBe("act");
  expect(screen.getByLabelText(/Step 1 of/)).toBeInTheDocument();
  press("Stop");
  expect(life.game!.view.k).toBe("care");
});

test("each sheet opens and closes, at every age", () => {
  for (const step of [1, 12, 20, 30, 45]) {
    const { life, k } = at(step);
    k.asleep = "no"; k.hour = 10; k.ill = null;
    const { unmount } = render(<App life={life} />);
    press("Guide");
    const box = screen.getByRole("dialog");
    for (const b of within(box).getAllByRole("button", { pressed: false })) fireEvent.click(b);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    for (const s of [/^Clothes/, /^Photo/, /^Growing/]) { press(/^More/); press(s); expect(document.body.textContent).not.toMatch(/undefined|NaN|\{n\}/); press("Close"); }
    press(/^(Play|Fun)/);
    const g = within(screen.getByRole("dialog")).getAllByRole("button").find((b) => GAMES.some((x) => x.name === b.textContent))!;
    fireEvent.click(g);
    expect(life.game!.view.k).toBe("act");
    unmount();
  }
});

test("starting over asks first", () => {
  const { life } = at(3);
  render(<App life={life} />);
  press("Game rules");
  press("Start over");
  expect(life.phase).toBe("play");
  press("Yes, start over");
  expect(life.phase).toBe("choose");
  expect(screen.getByText("Who is coming home?")).toBeInTheDocument();
});
