import { test, expect } from "@jest/globals";
import formatStatusProgress from "../../src/conductor-status/progress.mjs";

test("formats build progress and image log counts", () => {
  expect(formatStatusProgress({ percent: 42, eta: "3m", log: "120/8533" })).toBe(
    "42% eta=3m log=120/8533",
  );
  expect(formatStatusProgress({ image_log: "12/40" })).toBe("image-log=12/40");
  expect(formatStatusProgress({})).toBe("0% eta=pending log=0/0");
});
