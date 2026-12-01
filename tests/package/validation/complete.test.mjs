import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/complete.mjs";
import { packageSmoke2Complete } from "../../../src/package/validation.mjs";

test("exports smoke completion through the validation module", () =>
  expect(packageSmoke2Complete).toBe(method));
