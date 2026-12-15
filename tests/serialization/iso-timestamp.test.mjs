import { test, expect } from "@jest/globals";
import method from "../../src/serialization/iso-timestamp.mjs";
test("exposes the ISO timestamp method", () => expect(typeof method).toBe("function"));
test("formats the current time in UTC", () => {
  expect(method()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
});
