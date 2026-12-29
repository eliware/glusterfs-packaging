import { test, expect, jest } from "@jest/globals";
import publishReleaseReport from "../../../src/conductor/complete/release-report.mjs";

const setup = (overrides = {}) => ({
  runId: "run-1",
  results: [{ status: "fulfilled" }],
  env: (_key, fallback) => fallback,
  generateReleaseReport: jest.fn(async () => ({ cardUrl: "https://reports/card" })),
  exists: jest.fn(async () => true),
  log: jest.fn(),
  ...overrides,
});

test("publishes a report after confirming both report artifacts", async () => {
  const input = setup();
  await expect(publishReleaseReport(input)).resolves.toEqual({
    report: { cardUrl: "https://reports/card" },
    failed: false,
  });
  expect(input.generateReleaseReport).toHaveBeenCalledWith({
    runId: "run-1",
    results: input.results,
    outputRoot: "/var/eliware/glusterfs-repository",
    publicationValidationFailed: false,
    updateLatest: true,
  });
  expect(input.log).toHaveBeenCalledWith("release report staged", "run-1");
  expect(input.exists).toHaveBeenCalledTimes(2);
});

test("reports generation and artifact verification failures", async () => {
  const generationFailure = setup({
    generateReleaseReport: async () => {
      throw new Error("report unavailable");
    },
  });
  await expect(publishReleaseReport(generationFailure)).resolves.toEqual({
    report: null,
    failed: true,
  });
  expect(generationFailure.log).toHaveBeenCalledWith("release report failed", "report unavailable");

  const missingArtifact = setup({ exists: async () => false });
  await expect(publishReleaseReport(missingArtifact)).resolves.toEqual({
    report: null,
    failed: true,
  });
  expect(missingArtifact.log).toHaveBeenCalledWith(
    "release report failed",
    "release report artifacts were not written to the publication root",
  );
});
