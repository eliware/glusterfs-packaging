import { expect, jest, test } from "@jest/globals";
import finalizeCompletion from "../../../src/conductor/complete/finalize.mjs";

const setup = (overrides = {}) => ({
  runId: "run-1",
  next: { runs: [{ results: [] }] },
  dryRun: false,
  env: (_key, fallback) => fallback,
  generateReleaseReport: jest.fn(async () => ({ cardUrl: "report" })),
  exists: async () => true,
  log: jest.fn(),
  publicationValidationFailed: false,
  finalizePublication: jest.fn(async () => {}),
  failed: false,
  partial: false,
  ...overrides,
});

test("creates the report and finalizes publication after successful lanes", async () => {
  const input = setup();
  await expect(finalizeCompletion(input)).resolves.toMatchObject({
    report: { cardUrl: "report" },
    reportFailed: false,
    finalizationFailed: false,
    failed: false,
  });
  expect(input.generateReleaseReport).toHaveBeenCalled();
  expect(input.finalizePublication).toHaveBeenCalledTimes(1);
});

test("skips report and finalization work during a dry run", async () => {
  const input = setup({ dryRun: true });
  await expect(finalizeCompletion(input)).resolves.toMatchObject({ report: null, failed: false });
  expect(input.generateReleaseReport).not.toHaveBeenCalled();
  expect(input.finalizePublication).not.toHaveBeenCalled();
});

test("does not finalize after lane or report failure", async () => {
  const laneFailure = setup({ failed: true });
  await finalizeCompletion(laneFailure);
  expect(laneFailure.generateReleaseReport).toHaveBeenCalledWith(
    expect.objectContaining({ updateLatest: false }),
  );
  expect(laneFailure.finalizePublication).not.toHaveBeenCalled();
  const reportFailure = setup({
    generateReleaseReport: jest.fn(async () => {
      throw new Error("report failed");
    }),
  });
  await expect(finalizeCompletion(reportFailure)).resolves.toMatchObject({
    report: null,
    reportFailed: true,
    failed: true,
  });
  expect(reportFailure.finalizePublication).not.toHaveBeenCalled();
});

test("reports missing or failed final publication checks", async () => {
  const missing = setup({ finalizePublication: undefined });
  await expect(finalizeCompletion(missing)).resolves.toMatchObject({
    finalizationFailed: true,
    failed: true,
  });
  const rejected = setup({
    finalizePublication: jest.fn(async () => {
      throw new Error("signature failed");
    }),
  });
  await expect(finalizeCompletion(rejected)).resolves.toMatchObject({
    finalizationFailed: true,
    failed: true,
  });
  expect(rejected.log).toHaveBeenCalledWith(
    "final repository signing or verification failed",
    "signature failed",
  );
});
