import type { ReactNode } from "react";
import { createPortal } from "react-dom";

const LINES = {
  milk: "M9 3h6M10 3v3.500L8 9v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2-2.500V3M8 12h4M8 16h4",
  food: "M4 11h16a8 8 0 0 1-5 7.400V20H9v-1.600A8 8 0 0 1 4 11ZM8 8c0-2 1.500-2.500 1.500-4M13 8c0-2 1.500-2.500 1.500-4",
  sleep: "M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500ZM14 4h5l-5 6h5",
  nappy: "M3 6h18v4c-4 .5-6 3.500-6.500 8h-5C9 13.500 7 10.500 3 10V6ZM3 8h3M18 8h3",
  potty: "M5 10h14l-1.500 9h-11L5 10ZM4 10c0-1.500 1-2 2-2h12c1 0 2 .5 2 2M8 8V5h4",
  school: "M3 9l9-4 9 4-9 4-9-4ZM7 11v5c2.500 2 7.500 2 10 0v-5M21 9v6",
  bath: "M3 12h18v1a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6v-1ZM6 12V6a2 2 0 0 1 4 0M7 21l1-2M17 21l-1-2",
  love: "M12 20C5 15.500 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20Z",
  talk: "M4 5h16v11h-9l-5 4v-4H4V5ZM8 9h8M8 12h5",
  play: "M5 20V11h7v9H5ZM12 20v-6h7v6h-7ZM8 11l4-7 4 7",
  doctor: "M6 4v5a4 4 0 0 0 8 0V4M6 4h2M12 4h2M10 13v2a5 5 0 0 0 9 2M19 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  book: "M12 6.500C10 5 7 4.500 3.500 4.800v13.700c3.500-.3 6.500.2 8.500 1.700 2-1.500 5-2 8.500-1.700V4.800C17 4.500 14 5 12 6.500ZM12 6.500v13.700",
  shirt: "M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0Z",
  album: "M4 5h16v14H4V5ZM4 16l5-5 4 4 3-2 4 3M15.500 9h.01",
  grow: "M12 20v-9M12 13c-4 0-6-2-6-6 4 0 6 2 6 6ZM12 11c0-4 2-6 6-6 0 4-2 6-6 6ZM7 20h10",
  help: "M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21c0-4 3-6 7-6s7 2 7 6M17 5l2-2M19 8h2",
  again: "M4 12a8 8 0 1 0 2.500-5.800M4 4v4.500h4.500",
  close: "M6 6l12 12M18 6L6 18",
  sound: "M4 9.500h4l5-4.500v14l-5-4.500H4ZM16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11",
} as const;
export type IconName = keyof typeof LINES;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 3 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={LINES[name]} />
    </svg>
  );
}

const LOOK = { main: "bg-accent text-paper", plain: "bg-panel text-ink border border-line", quiet: "text-ink" };

export function Btn({ look = "plain", className = "", ...rest }: { look?: keyof typeof LOOK } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`min-h-[44px] min-w-[44px] rounded-xl px-3 py-1 text-[15px] font-bold leading-tight transition-transform active:scale-[.97] disabled:opacity-45 ${LOOK[look]} ${className}`} {...rest} />;
}

export function Bar({ value, label, plain }: { value: number; label: string; plain?: boolean }) {
  const v = Math.round(value);
  const colour = plain ? "bg-accent" : v < 25 ? "bg-danger" : v < 50 ? "bg-warning" : "bg-success";
  return (
    <span className="block h-[6px] w-full overflow-hidden rounded-full bg-line" role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      {/* dynamic: the width is the value */}
      <span className={`block h-full rounded-full ${colour}`} style={{ width: `${v}%` }} />
    </span>
  );
}

/** Slides over the buttons, so the child stays in view above it. */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const sheet = (
    <section role="dialog" aria-label={title} className={`absolute inset-x-0 bottom-0 z-20 mx-auto flex max-h-full max-w-[560px] flex-col rounded-t-2xl border-t border-line bg-paper px-3 pb-3 shadow-[0_-8px_30px_rgba(0,0,0,.22)] landscape:inset-y-0 landscape:left-auto landscape:mx-0 ${wide ? "landscape:w-full landscape:max-w-[620px]" : "landscape:w-[332px]"} landscape:rounded-none landscape:border-l landscape:border-t-0`}>
      <header className="flex h-[48px] shrink-0 items-center gap-2">
        <h2 className="flex-1 truncate font-display text-[19px] font-bold">{title}</h2>
        <Btn look="quiet" className="-mr-2 grid place-items-center !px-0" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </Btn>
      </header>
      {children}
    </section>
  );
  // Over the whole view, never inside the panel that asked for it.
  const stage = document.getElementById("stage");
  return stage ? createPortal(sheet, stage) : sheet;
}

export interface Dot { color: string; name: string; second?: string }
/** A row of colours to choose from. */
export function Colours({ label, list, at, pick }: { label: string; list: Dot[]; at: number; pick: (i: number) => void }) {
  return (
    <div role="group" aria-label={label} className="flex justify-between">
      {list.map((c, i) => (
        <button key={c.name} type="button" aria-label={c.name} aria-pressed={i === at} onClick={() => pick(i)} className="grid h-[44px] min-w-0 max-w-[60px] flex-1 place-items-center">
          {/* dynamic: the colour is the choice */}
          <span className={`block h-[32px] w-[32px] rounded-full border border-line ${i === at ? "outline-[3px] outline-offset-2 outline-accent" : ""}`} style={{ background: c.second ? `radial-gradient(circle, #111 26%, ${c.second} 28%, ${c.color} 62%)` : c.color }} />
        </button>
      ))}
    </div>
  );
}
/** A few words to choose between, side by side. */
export function Choice<T extends string | number>({ label, list, at, pick }: { label: string; list: [T, string][]; at: T; pick: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5 rounded-xl bg-panel p-0.5">
      {list.map(([v, name]) => (
        <button key={v} type="button" aria-pressed={v === at} onClick={() => pick(v)} className={`min-h-[44px] flex-1 rounded-lg px-1 text-[14px] font-bold leading-tight ${v === at ? "bg-accent text-paper" : "text-ink"}`}>{name}</button>
      ))}
    </div>
  );
}
