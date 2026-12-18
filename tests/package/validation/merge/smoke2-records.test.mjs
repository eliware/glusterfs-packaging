import { test, expect } from "@jest/globals";
import method from "../../../../src/package/validation/merge/smoke2-records.mjs";
import { default as mergePackageSmoke2Records } from "../../../../src/package/validation/merge/smoke2-records.mjs";

test("exports smoke record merging through the validation module", () =>
  expect(mergePackageSmoke2Records).toBe(method));
