import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/targets.mjs";

test("exposes the package smoke target selection method", () =>
  expect(typeof method).toBe("function"));
