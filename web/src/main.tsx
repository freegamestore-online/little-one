import { GameShell, GameTopbar } from "@freegamestore/games";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

/* While the full game is being checked, the address shows a waiting screen. #check opens the game with a list of
   what overflows or fails, so that it can be put right before it becomes the first screen. */
const check = location.hash === "#check";
const Full = lazy(() => import("./App"));
const root = createRoot(document.getElementById("root")!);

if (check) {
  const seen: string[] = [];
  addEventListener("error", (e) => seen.push(`error: ${e.message}`));
  addEventListener("unhandledrejection", (e) => seen.push(`rejected: ${String(e.reason)}`));
  const said = console.error.bind(console);
  console.error = (...a: unknown[]) => { seen.push(`console: ${a.map(String).join(" ").slice(0, 300)}`); said(...a); };
  const box = document.createElement("pre");
  box.className = "fixed bottom-0 left-0 z-50 max-h-40 w-full overflow-auto bg-ink p-1 text-[10px] text-paper";
  document.body.append(box);
  setInterval(() => {
    const out: string[] = [];
    const d = document.documentElement;
    out.push(`window ${innerWidth}x${innerHeight} page ${d.scrollWidth}x${d.scrollHeight}`);
    for (const e of document.querySelectorAll<HTMLElement>("body *, body, html")) {
      if (box.contains(e)) continue;
      const s = getComputedStyle(e);
      const x = /hidden|clip/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1;
      const y = /hidden|clip/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1;
      if (x || y) out.push(`${e.tagName}#${e.id}.${String(e.className).slice(0, 80)} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight} ${(e.textContent ?? "").slice(0, 40)}`);
    }
    box.textContent = [...out, ...seen.slice(0, 12)].join("\n");
  }, 1000);
  root.render(<StrictMode><Suspense><Full /></Suspense></StrictMode>);
} else {
  root.render(
    <StrictMode>
      <GameShell topbar={<GameTopbar title="Little One" />}>
        <div className="grid h-full place-items-center bg-paper p-4 text-center text-ink"><p className="text-[17px] font-bold">Getting the nursery ready. Please come back soon.</p></div>
      </GameShell>
    </StrictMode>,
  );
}
