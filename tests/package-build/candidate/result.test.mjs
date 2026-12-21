import { expect, test } from "@jest/globals";
import createCandidateResult from "../../../src/package-build/candidate/result.mjs";

test("includes the distribution only for Debian candidates", () => {
  expect(
    createCandidateResult({ format: "deb", targetOs: "ubuntu", suite: "noble" }),
  ).toMatchObject({ distribution: "ubuntu", suite: "noble", smoke_stage: "smoke-1" });
  expect(createCandidateResult({ format: "rpm" })).not.toHaveProperty("distribution");
});
