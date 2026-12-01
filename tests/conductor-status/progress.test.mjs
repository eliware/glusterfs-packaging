import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/progress.mjs";
import { formatStatusProgress } from "../../src/conductor-status.mjs";

test("exports the progress formatter through the public module", () =>
  expect(formatStatusProgress).toBe(method));
