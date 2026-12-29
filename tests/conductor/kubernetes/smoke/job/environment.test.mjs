import { expect, test } from "@jest/globals";
import validateSmokeEnvironment from "../../../../../src/conductor/kubernetes/smoke/job/environment.mjs";

test("accepts additional unprotected smoke variables", () => {
  expect(validateSmokeEnvironment([{ name: "SIGNED_CANDIDATE", value: "true" }])).toBeUndefined();
});

test.each([
  "SMOKE_RESULT",
  "CONDUCTOR_RUN_ID",
  "CONDUCTOR_SMOKE_LANE",
  "CONDUCTOR_SMOKE_REQUEST_ID",
  "CONDUCTOR_SMOKE_ATTEMPT",
  "CONDUCTOR_SMOKE_DISTRIBUTION",
  "CONDUCTOR_SMOKE_STAGE",
  "CONDUCTOR_SOURCE_REVISION",
  "CONDUCTOR_SMOKE_CANDIDATE_DIGEST",
])("rejects overrides for protected smoke variable %s", (name) => {
  expect(() => validateSmokeEnvironment([{ name, value: "/other" }])).toThrow(
    "cannot override protected smoke variables",
  );
});
