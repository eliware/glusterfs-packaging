import { expect, test } from "@jest/globals";
import checkpointProof from "../../../src/conductor/select-lane-image-jobs/checkpoint-proof.mjs";
test("rejects unknown providers and never trusts missing provenance", async () => {
  expect(
    await checkpointProof({ imageCheckpoint: { result: { build: { provider: "other" } } } }),
  ).toEqual({ identityValid: false, provenanceValid: false });
  expect(
    await checkpointProof({ imageCheckpoint: { result: { build: { provider: "actions" } } } }),
  ).toEqual({ identityValid: true, provenanceValid: false });
});
