import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/passed.mjs";
import { default as packageSmoke2Passed } from "../../../src/package/validation/passed.mjs";

test("exports smoke result checks through the validation module", () =>
  expect(packageSmoke2Passed).toBe(method));
