import { expect, test } from "@jest/globals";
import prepare from "../../../../src/conductor/kubernetes/lifecycle/prepare.mjs";
test("uses the staged digest without a package directory", async () => {
  const digest = "sha256:" + "d".repeat(64);
  const result = await prepare({
    smokeStage: "smoke-3",
    environment: { CONDUCTOR_SMOKE_EXPECTED_LABELS: "{}" },
    stage: async () => ({ reference: "image@" + digest, labels: {} }),
    make: async () => {},
  });
  expect(result.candidateDigest).toBe(digest);
});
