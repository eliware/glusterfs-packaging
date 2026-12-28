import { test, expect } from "@jest/globals";
import method from "../../src/serialization/date-stamp.mjs";
test("uses the current date when the input is omitted", () => {
  expect(method()).toMatch(/^\d{4}\.\d{2}\.\d{2}$/);
});
