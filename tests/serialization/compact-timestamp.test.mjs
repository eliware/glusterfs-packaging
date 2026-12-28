import { test, expect } from "@jest/globals";
import method from "../../src/serialization/compact-timestamp.mjs";
test("uses the current time when the input is omitted", () => {
  expect(method()).toMatch(/^\d{17}$/);
});
