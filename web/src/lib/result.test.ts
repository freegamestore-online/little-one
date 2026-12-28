import { GUIDE_LINES } from "./result";

test("every guide line is short enough to read aloud", () => {
  for (const line of GUIDE_LINES) expect(line.length, line).toBeLessThan(220);
});
