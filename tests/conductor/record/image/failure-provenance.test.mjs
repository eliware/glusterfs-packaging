import { expect, jest, test } from "@jest/globals";
import recordImageFailureProvenance from "../../../../src/conductor/record/image/failure-provenance.mjs";

test("writes failure provenance for the failed distribution", async () => {
  const writeImageFailureProvenance = jest.fn(async () => "failure-prov");
  const lane = { id: "lane1" };
  const error = new Error("build failed");
  await expect(
    recordImageFailureProvenance({
      lane,
      distribution: "oracle",
      publishedCandidate: "candidate-1",
      error,
      writeImageFailureProvenance,
      log: jest.fn(),
    }),
  ).resolves.toBe("failure-prov");
  expect(writeImageFailureProvenance).toHaveBeenCalledWith(lane, "oracle", "candidate-1", error);
});

test("logs provenance failures and returns an empty reference", async () => {
  const log = jest.fn();
  await expect(
    recordImageFailureProvenance({
      lane: { id: "lane1" },
      distribution: "oracle",
      publishedCandidate: "candidate-1",
      error: new Error("build failed"),
      writeImageFailureProvenance: async () => {
        throw new Error("disk full");
      },
      log,
    }),
  ).resolves.toBe("");
  expect(log).toHaveBeenCalledWith("lane1: failure provenance failed", "disk full");
});
