import { expect, jest, test } from "@jest/globals";
import { EventEmitter } from "node:events";
const handlers = jest.fn();
const signals = jest.fn();
jest.unstable_mockModule("@eliware/common/errors", () => ({ registerHandlers: handlers }));
jest.unstable_mockModule("@eliware/common/signals", () => ({ registerSignals: signals }));
const { default: launch } = await import("../../src/conductor/launch.mjs");

test("cancels the active operation once and removes both registrations", async () => {
  const processObj = new EventEmitter();
  const aborted = jest.fn();
  await launch(async ({ shutdown }) => {
    shutdown.signal.addEventListener("abort", aborted);
    const options = signals.mock.calls.at(-1)[0];
    expect(options.signal.aborted).toBe(false);
    options.shutdownHook();
    options.shutdownHook();
    expect(shutdown.signal.reason.message).toContain("shutdown signal");
  }, processObj);
  expect(aborted).toHaveBeenCalledTimes(1);
  expect(processObj.exitCode).toBe(1);
  expect(handlers.mock.calls.at(-1)[0].signal.aborted).toBe(true);
  expect(signals.mock.calls.at(-1)[0].signal.aborted).toBe(true);
});
test("removes handlers on startup and registration failures", async () => {
  await expect(
    launch(async () => {
      throw new Error("startup");
    }),
  ).rejects.toThrow("startup");
  expect(signals.mock.calls.at(-1)[0].signal.aborted).toBe(true);
  signals.mockImplementationOnce(() => {
    throw new Error("registration");
  });
  await expect(launch(jest.fn())).rejects.toThrow("registration");
  expect(handlers.mock.calls.at(-1)[0].signal.aborted).toBe(true);
});
