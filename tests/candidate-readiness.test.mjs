import { expect, jest, test } from "@jest/globals";

const wait = jest.fn(async () => ({ ready: true }));
const write = jest.fn(async () => ({ written: true }));
jest.unstable_mockModule("../src/candidate-readiness/wait.mjs", () => ({ default: wait }));
jest.unstable_mockModule("../src/candidate-readiness/write.mjs", () => ({ default: write }));
const { waitForCandidate, writeCandidateManifest } = await import("../src/candidate-readiness.mjs");

test("routes public manifest operations to their implementations", async () => {
  await expect(waitForCandidate({ candidateDir: "/candidate" })).resolves.toEqual({ ready: true });
  await expect(writeCandidateManifest({ candidateDir: "/candidate" })).resolves.toEqual({
    written: true,
  });
  expect(wait).toHaveBeenCalledWith({ candidateDir: "/candidate" });
  expect(write).toHaveBeenCalledWith({ candidateDir: "/candidate" });
});
