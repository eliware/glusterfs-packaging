import { test, expect } from "@jest/globals";
import formatEta from "../../src/progress-estimate/format-eta.mjs";
test("formats compact ETAs", () => {
  expect(formatEta(12)).toBe("12s");
  expect(formatEta(125)).toBe("2m05s");
  expect(formatEta(-1)).toBe("pending");
});
