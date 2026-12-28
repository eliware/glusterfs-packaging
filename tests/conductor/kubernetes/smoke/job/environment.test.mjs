import { expect, test } from "@jest/globals";
import validateSmokeEnvironment from "../../../../../src/conductor/kubernetes/smoke/job/environment.mjs";

test("accepts additional unprotected smoke variables", () => {
  expect(validateSmokeEnvironment([{ name: "SIGNED_CANDIDATE", value: "true" }])).toBeUndefined();
});

test("rejects overrides for protected smoke variables", () => {
  expect(() => validateSmokeEnvironment([{ name: "SMOKE_RESULT", value: "/other" }])).toThrow(
    "cannot override protected smoke variables",
  );
});
