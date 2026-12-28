import { GameShell, GameTopbar } from "@freegamestore/games";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <GameShell topbar={<GameTopbar title="Little One" />}>
      <div className="grid h-full place-items-center bg-paper p-4 text-center text-ink"><p className="text-[17px] font-bold">Getting the nursery ready. Please come back soon.</p></div>
    </GameShell>
  </StrictMode>,
);
