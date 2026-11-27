import { test, expect, jest } from "@jest/globals";
import retryUpstream from "../../src/conductor/retry-upstream.mjs";

const base = (overrides = {}) => ({
  label: "Gluster API",
  operation: async () => "ready",
  attempts: 3,
  backoffMs: 100,
  sleep: jest.fn(async () => {}),
  random: () => 0,
  log: jest.fn(),
  notifyFailure: jest.fn(async () => {}),
  ...overrides,
});

test("returns the successful upstream result", async () => {
  await expect(retryUpstream(base())).resolves.toBe("ready");
});

test("retries transient failures with exponential delays", async () => {
  const operation = jest
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue("ready");
  const input = base({ operation });
  await expect(retryUpstream(input)).resolves.toBe("ready");
  expect(input.sleep).toHaveBeenCalledWith(100);
  expect(input.log).toHaveBeenCalled();
});

test("notifies after the last failed attempt", async () => {
  const failure = new Error("offline");
  const notifyFailure = jest.fn(async () => {});
  await expect(
    retryUpstream(
      base({
        attempts: 1,
        operation: async () => {
          throw failure;
        },
        notifyFailure,
      }),
    ),
  ).rejects.toMatchObject({ cause: failure });
  expect(notifyFailure).toHaveBeenCalled();
});

test("includes string errors in the exhausted retry message", async () => {
  await expect(
    retryUpstream(
      base({
        attempts: 1,
        operation: async () => {
          throw "offline";
        },
      }),
    ),
  ).rejects.toThrow("offline");
});

test("caps long backoff delays", async () => {
  const input = base({
    attempts: 2,
    backoffMs: 60000,
    random: () => 1,
    operation: jest.fn().mockRejectedValueOnce(new Error("again")).mockResolvedValue("ready"),
  });
  await retryUpstream(input);
  expect(input.sleep).toHaveBeenCalledWith(60000);
});
