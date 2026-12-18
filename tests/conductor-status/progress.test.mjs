import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/progress.mjs";
import { default as formatStatusProgress } from "../../src/conductor-status/progress.mjs";

test("exports the progress formatter through the public module", () =>
  expect(formatStatusProgress).toBe(method));
