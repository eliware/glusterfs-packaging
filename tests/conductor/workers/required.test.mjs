import { expect, test } from "@jest/globals";
import required from "../../../src/conductor/workers/required.mjs";
test("trims values and identifies missing worker fields", () => {
  expect(required({ id: " abc " }, "id", 0)).toBe("abc");
  expect(() => required({}, "id", 0)).toThrow("worker 1 requires id");
});
