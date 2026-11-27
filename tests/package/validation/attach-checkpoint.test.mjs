import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/attach-checkpoint.mjs";

test("exposes the published package checkpoint attachment method", () =>
  expect(typeof method).toBe("function"));
