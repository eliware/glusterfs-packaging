import { test, expect } from "@jest/globals";
import checkpoints from "../../src/progress-estimate/checkpoints.mjs";
test("provides build progress checkpoints", () => {
  expect(checkpoints.at(-1)).toEqual([8533, 387]);
});
