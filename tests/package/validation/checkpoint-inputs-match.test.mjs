import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/checkpoint-inputs-match.mjs";

test("exposes the package checkpoint matching method", () =>
  expect(typeof method).toBe("function"));
