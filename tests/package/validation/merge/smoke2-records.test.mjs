import { test, expect } from "@jest/globals";
import method from "../../../../src/package/validation/merge/smoke2-records.mjs";

test("exposes the package smoke result merging method", () =>
  expect(typeof method).toBe("function"));
