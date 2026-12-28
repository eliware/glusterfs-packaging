import { test, expect } from "@jest/globals";
import method from "../../src/discord-notifier/truncate.mjs";

test("keeps text within the limit and truncates longer text", () => {
  expect(method("short", 5)).toBe("short");
  expect(method("long message", 5)).toBe("long…");
});

test("handles empty values and non-positive limits", () => {
  expect(method(null, 10)).toBe("");
  expect(method("text", 0)).toBe("…");
  expect(method("text", -2)).toBe("…");
});
