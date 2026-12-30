import { expect, test } from "@jest/globals";
import verifyIdentity from "../../../src/conductor/select-lane-image-jobs/identity.mjs";
test("requires published proof at the original run path", () => {
  const imageCheckpoint = {
    status: "published",
    result: { run_id: "7", build: { provider: "buildkit" } },
  };
  expect(
    verifyIdentity({
      imageCheckpoint,
      lane: { id: "deb" },
      distribution: "ubuntu",
      provenance: "/wrong",
    }).identityValid,
  ).toBe(false);
});
