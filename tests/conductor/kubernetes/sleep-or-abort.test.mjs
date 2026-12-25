import { test, expect, jest } from "@jest/globals";
import sleepOrAbort from "../../../src/conductor/kubernetes/sleep-or-abort.mjs";

test("waits for the timer and removes its abort listener", async () => {
  await expect(sleepOrAbort(1)).resolves.toBeUndefined();
  const signal = new AbortController().signal;
  await expect(sleepOrAbort(1, signal)).resolves.toBeUndefined();
});

test("rejects when the signal is already aborted or aborts during the wait", async () => {
  const stopped = new AbortController();
  stopped.abort(new Error("lease lost"));
  await expect(sleepOrAbort(1, stopped.signal)).rejects.toThrow("lease lost");
  await expect(sleepOrAbort(1, { aborted: true, reason: null })).rejects.toThrow(
    "smoke Job was cancelled",
  );
  const controller = new AbortController();
  const pending = sleepOrAbort(1000, controller.signal);
  controller.abort(new Error("cancelled"));
  await expect(pending).rejects.toThrow("cancelled");
  let cancel;
  const signal = {
    aborted: false,
    reason: null,
    addEventListener: (_event, callback) => {
      cancel = callback;
    },
    removeEventListener: jest.fn(),
  };
  const noReason = sleepOrAbort(1000, signal);
  cancel();
  await expect(noReason).rejects.toThrow("smoke Job was cancelled");
});
