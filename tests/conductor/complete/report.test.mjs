import { expect, jest, test } from "@jest/globals";
import createCompletionReport from "../../../src/conductor/complete/report.mjs";

test("skips report generation for dry runs", async () => {
  await expect(createCompletionReport({ dryRun: true })).resolves.toEqual({
    report: null,
    failed: false,
  });
});

test("generates release reports and records artifact failures", async () => {
  const generateReleaseReport = jest.fn(async () => ({ cardUrl: "report" }));
  const exists = jest.fn(async () => true);
  await expect(
    createCompletionReport({
      dryRun: false,
      runId: "run-1",
      results: [],
      env: (_name, fallback) => fallback,
      generateReleaseReport,
      exists,
      log: jest.fn(),
    }),
  ).resolves.toEqual({ report: { cardUrl: "report" }, failed: false });
  exists.mockResolvedValue(false);
  await expect(
    createCompletionReport({
      dryRun: false,
      runId: "run-1",
      results: [],
      env: (_name, fallback) => fallback,
      generateReleaseReport,
      exists,
      log: jest.fn(),
    }),
  ).resolves.toEqual({ report: null, failed: true });
});
