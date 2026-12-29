import { expect, jest, test } from "@jest/globals";
import notifyCompletion from "../../../src/conductor/complete/notification.mjs";

const setup = (overrides = {}) => ({
  runId: "run-1",
  results: [{ status: "fulfilled", value: { image_failures: [] } }],
  next: { runs: [{ results: [] }] },
  dryRun: false,
  env: (_key, fallback) => fallback,
  generateReleaseReport: jest.fn(async () => ({ cardUrl: "report" })),
  exists: async () => true,
  log: jest.fn(),
  publicationValidationFailed: false,
  notifyConductor: jest.fn(async () => {}),
  finalizePublication: jest.fn(async () => {}),
  failed: false,
  partial: false,
  ...overrides,
});

test("formats optional target failures in the completion payload", async () => {
  const input = setup({
    results: [
      {
        status: "fulfilled",
        value: { image_failures: [{ distribution: "oracle", error: "failed" }] },
      },
    ],
  });
  await notifyCompletion(input);
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({
      fields: expect.arrayContaining([
        { name: "Optional target failures", value: "oracle: failed" },
      ]),
    }),
  );
});

test("reports failure when final manifest signing is not configured", async () => {
  const input = setup({ finalizePublication: undefined });
  await expect(notifyCompletion(input)).resolves.toMatchObject({ failed: true });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure" }),
  );
});

test("skips finalization and notification during a dry run", async () => {
  const input = setup({ dryRun: true });
  await expect(notifyCompletion(input)).resolves.toMatchObject({ failed: false, report: null });
  expect(input.finalizePublication).not.toHaveBeenCalled();
  expect(input.notifyConductor).not.toHaveBeenCalled();
});

test("reports a lane failure without finalizing the repository", async () => {
  const input = setup({ failed: true });
  await expect(notifyCompletion(input)).resolves.toMatchObject({ failed: false });
  expect(input.finalizePublication).not.toHaveBeenCalled();
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure" }),
  );
});

test("reports a release report failure without finalizing the repository", async () => {
  const input = setup({
    generateReleaseReport: jest.fn(async () => {
      throw new Error("report failed");
    }),
  });
  await expect(notifyCompletion(input)).resolves.toMatchObject({ failed: true, report: null });
  expect(input.finalizePublication).not.toHaveBeenCalled();
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure" }),
  );
});

test("reports optional target failures and missing failure details", async () => {
  const input = setup({
    partial: true,
    results: [{ status: "fulfilled", value: {} }],
  });
  await notifyCompletion(input);
  expect(input.finalizePublication).not.toHaveBeenCalled();
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({
      status: "warning",
      fields: expect.arrayContaining([{ name: "Optional target failures", value: "None" }]),
    }),
  );
});
