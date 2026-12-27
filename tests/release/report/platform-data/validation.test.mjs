import { expect, test } from "@jest/globals";
import countValidationChecks from "../../../../src/release/report/platform-data/validation.mjs";

test("counts passed and total validation checks", () => {
  expect(
    countValidationChecks({
      checks: {
        install: { status: "passed" },
        smoke: { status: "failed" },
        skipped: null,
      },
    }),
  ).toEqual({ passed: 1, total: 3 });
});

test("returns zero counts when validation checks are absent", () => {
  expect(countValidationChecks()).toEqual({ passed: 0, total: 0 });
});
