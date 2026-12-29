import { expect, jest, test } from "@jest/globals";
import waitForSmokeJob from "../../../../src/conductor/kubernetes/smoke/wait-job.mjs";

test("polls until the smoke Job succeeds", async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce({ status: { failed: 1, active: 1 } })
    .mockResolvedValueOnce({
      status: { conditions: [{ type: "Failed", status: "True" }], terminating: 1 },
    })
    .mockResolvedValueOnce({ status: { succeeded: 1 } });
  const sleep = jest.fn(async () => {});
  await expect(
    waitForSmokeJob({ request, jobUrl: "/job", sleep, now: () => 0 }),
  ).resolves.toMatchObject({ status: { succeeded: 1 } });
  expect(sleep).toHaveBeenCalledWith(2000, undefined);
});

test("rejects failed and cancelled smoke Jobs", async () => {
  await expect(
    waitForSmokeJob({
      request: async () => ({ status: { conditions: [{ type: "Failed", status: "True" }] } }),
      jobUrl: "/job",
      now: () => 0,
    }),
  ).rejects.toThrow("smoke Job failed");
  await expect(
    waitForSmokeJob({
      request: async () => ({ status: { conditions: [{ type: "Failed", status: "True" }] } }),
      jobUrl: "/job",
      now: () => 0,
    }),
  ).rejects.toThrow("smoke Job failed");
  const controller = new AbortController();
  controller.abort(new Error("lease lost"));
  await expect(
    waitForSmokeJob({ request: jest.fn(), jobUrl: "/job", signal: controller.signal }),
  ).rejects.toThrow("lease lost");
  await expect(
    waitForSmokeJob({
      request: jest.fn(),
      jobUrl: "/job",
      signal: { aborted: true },
    }),
  ).rejects.toThrow("smoke Job was cancelled");
});

test("times out after the configured deadline", async () => {
  await expect(
    waitForSmokeJob({ request: jest.fn(), jobUrl: "/job", timeoutMs: 0, now: () => 0 }),
  ).rejects.toThrow("smoke Job timed out");
});
