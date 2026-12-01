import { expect, test } from "@jest/globals";
import { waitForCandidate, writeCandidateManifest } from "../src/candidate-readiness.mjs";
import waitForCandidateImplementation from "../src/candidate-readiness/wait.mjs";
import writeCandidateManifestImplementation from "../src/candidate-readiness/write.mjs";

test("exports the candidate manifest writer and verifier", () => {
  expect(waitForCandidate).toBe(waitForCandidateImplementation);
  expect(writeCandidateManifest).toBe(writeCandidateManifestImplementation);
});
