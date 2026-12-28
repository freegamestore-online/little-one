/** What is read aloud never holds a name, so that it can be recorded. */
export function spoken(text: string, name: string): string {
  let t = text;
  if (name) t = t.replace(/^(.*)$/s, (s) => s.split(name).join("your child"));
  t = t.replaceAll("{n}", "your child").replace(/(^|[.!?]\s+|“)your child/g, (_, a: string) => `${a}Your child`);
  return t.replace(/[“”]/g, "").replaceAll("…", "...").replaceAll("−", "minus").replaceAll("°C", "degrees").trim();
}
/** A short stable name for a line. */
export function clipOf(words: string): string {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < words.length; i++) { const c = words.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) + 7; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
