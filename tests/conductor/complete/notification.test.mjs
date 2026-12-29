import { expect, jest, test } from "@jest/globals";
import notifyCompletion from "../../../src/conductor/complete/notification.mjs";

const setup = (overrides = {}) => ({
  runId: "run-1",
  results: [{ status: "fulfilled", value: { image_failures: [] } }],
  dryRun: false,
  notifyConductor: jest.fn(async () => {}),
  report: { cardUrl: "report" },
  failed: false,
  partial: false,
  reportFailed: false,
  finalizationFailed: false,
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
      fields: expect.arrayContaining([{ name: "Optional target failures", value: "oracle" }]),
    }),
  );
});

test("sends failure when report or finalization fails", async () => {
  const input = setup({ finalizationFailed: true });
  await notifyCompletion(input);
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure", report: null }),
  );
});

test("reports a failed lane without its command output", async () => {
  const input = setup({ failed: true });
  await notifyCompletion(input);
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({
      status: "failure",
      report: null,
      fields: expect.arrayContaining([{ name: "Run", value: "run-1" }]),
    }),
  );
});

test("skips notification during a dry run", async () => {
  const input = setup({ dryRun: true });
  await expect(notifyCompletion(input)).resolves.toBeUndefined();
  expect(input.notifyConductor).not.toHaveBeenCalled();
});

test("warns about optional target failures and missing failure details", async () => {
  const input = setup({ partial: true, results: [{ status: "fulfilled", value: {} }] });
  await notifyCompletion(input);
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({
      status: "warning",
      fields: expect.arrayContaining([{ name: "Optional target failures", value: "None" }]),
    }),
  );
});
