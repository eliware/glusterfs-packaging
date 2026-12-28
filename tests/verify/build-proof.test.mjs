import { expect, jest, test } from "@jest/globals";
import verifyBuildProof from "../../src/verify/build-proof.mjs";

test("verifies the detached proof signature", async () => {
  const run = jest.fn(async () => {});
  await expect(verifyBuildProof({ candidateDir: "/tmp/candidate", run })).resolves.toBe(true);
  expect(run).toHaveBeenCalledWith(
    "gpg",
    [
      "--batch",
      "--verify",
      "/tmp/candidate/build-proof.json.asc",
      "/tmp/candidate/build-proof.json",
    ],
    { sensitive: true },
  );
});
