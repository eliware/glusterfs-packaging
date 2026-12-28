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
