import { test, expect } from "@jest/globals";
import method from "../../../../src/package/validation/merge/smoke2-records.mjs";
import { mergePackageSmoke2Records } from "../../../../src/package/validation.mjs";

test("exports smoke record merging through the validation module", () =>
  expect(mergePackageSmoke2Records).toBe(method));
