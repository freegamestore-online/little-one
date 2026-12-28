/** How old the child is each morning, in years. Early on a day is a week or two; later it is half a year. */
export const STEPS = [
  0.02, 0.06, 0.11, 0.17, 0.25, 0.34, 0.42, 0.5, 0.6, 0.72, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.3, 2.6, 3, 3.5, 4, 4.5, 5, 5.5,
  6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16, 16.5, 17, 17.5, 18,
];
export const LAST = STEPS.length - 1;

export type Chapter = "newborn" | "baby" | "toddler" | "child" | "teen";
export const chapterOf = (age: number): Chapter => (age < 0.3 ? "newborn" : age < 1.1 ? "baby" : age < 3.4 ? "toddler" : age < 12 ? "child" : "teen");
export const roomOf = (age: number) => (age < 2.4 ? "baby" : age < 12 ? "child" : "teen") as "baby" | "child" | "teen";
export const CHAPTERS: { id: Chapter; name: string; from: number; about: string }[] = [
  { id: "newborn", name: "Newborn", from: 0, about: "The first weeks: feeds, sleep and learning to read each other." },
  { id: "baby", name: "Baby", from: 5, about: "3 months to 1 year: smiles, first foods, crawling." },
  { id: "toddler", name: "Toddler", from: 13, about: "1 to 3: walking, first words, big feelings." },
  { id: "child", name: "Child", from: 21, about: "4 to 11: school, friends, learning to do things alone." },
  { id: "teen", name: "Teenager", from: 37, about: "12 to 18: trust, moods, screens and freedom." },
];

export function ageText(age: number): string {
  if (age < 0.24) { const w = Math.max(1, Math.round(age * 52)); return w === 1 ? "1 week" : `${w} weeks`; }
  if (age < 1.95) { const m = Math.round(age * 12); return m === 12 ? "1 year" : m > 12 ? `1 year ${m - 12} mo` : `${m} months`; }
  const y = Math.floor(age + 0.01);
  return age - y > 0.3 ? `${y} and a half` : `${y} years`;
}

/** The same, short enough for the bar at the top of a small phone. */
export function ageShort(age: number): string {
  if (age < 0.24) return `${Math.max(1, Math.round(age * 52))} wk`;
  if (age < 1.95 && Math.round(age * 12) !== 12) return `${Math.round(age * 12)} mo`;
  const y = Math.floor(age + 0.01);
  return age - y > 0.3 ? `${y}½` : `${y}`;
}

export type Need = "food" | "rest" | "clean" | "play" | "love" | "extra";
export const NEEDS: Need[] = ["food", "rest", "extra", "clean", "love", "play"];

/** The sixth need is the nappy, then the potty, then school. */
export const extraOf = (age: number) => (age < 2 ? "nappy" : age < 3.4 ? "potty" : "learn") as "nappy" | "potty" | "learn";

export function needName(n: Need, age: number): string {
  const c = chapterOf(age);
  const little = c === "newborn" || c === "baby";
  if (n === "food") return little ? "Feed" : "Eat";
  if (n === "rest") return "Sleep";
  if (n === "clean") return little || age < 5 ? "Bath" : "Wash";
  if (n === "play") return age < 12 ? "Play" : "Fun";
  if (n === "love") return age < 3.4 ? "Cuddle" : "Talk";
  return { nappy: "Nappy", potty: "Potty", learn: age < 5 ? "Learn" : "School" }[extraOf(age)];
}

/** Seconds of being awake that empty a need from full. */
export function lasts(n: Need, age: number): number {
  const at = (pts: [number, number][]) => {
    let p = pts[0]!;
    for (const q of pts) { if (age <= q[0]) { const k = q[0] === p[0] ? 0 : (age - p[0]) / (q[0] - p[0]); return p[1] + (q[1] - p[1]) * Math.max(0, k); } p = q; }
    return p[1];
  };
  if (n === "food") return at([[0, 150], [0.5, 200], [1.5, 260], [4, 230], [18, 240]]);
  if (n === "rest") return at([[0, 130], [0.5, 220], [1.5, 330], [3, 480], [18, 520]]);
  if (n === "extra") return at([[0, 210], [1, 280], [2, 260], [3.3, 330], [3.4, 360], [18, 380]]);
  if (n === "clean") return at([[0, 900], [1, 700], [3, 520], [18, 560]]);
  if (n === "play") return at([[0, 420], [0.5, 300], [3, 260], [18, 330]]);
  return at([[0, 230], [0.5, 300], [3, 300], [18, 400]]);
}

/** Hours of sleep a day that health services suggest for the age. */
export const sleepHours = (age: number) => (age < 0.3 ? "14 to 17" : age < 1 ? "12 to 16" : age < 3 ? "11 to 14" : age < 5 ? "10 to 13" : age < 14 ? "9 to 11" : "8 to 10");
