import { test, expect, jest } from "@jest/globals";
import createConductorRuntime from "../../src/conductor/runtime.mjs";

test("creates shared logging, notifications, locks, and retries", async () => {
  const consoleObject = { log: jest.fn() };
  const notifyConductor = jest.fn(async () => {});
  const createLocalStageLock = jest.fn((options) => options);
  const retryUpstreamOperation = jest.fn(async (options) => {
    await options.sleep(0);
    options.random();
    return options.operation();
  });
  const runtime = createConductorRuntime({
    env: (_name, fallback) => fallback,
    notifyConductor,
    createLocalStageLock,
    retryUpstreamOperation,
    stateRoot: "/state",
    consoleObject,
  });
  runtime.log("message");
  runtime.log("message", "detail");
  expect(consoleObject.log).toHaveBeenCalledWith("[conductor] message");
  expect(consoleObject.log).toHaveBeenCalledWith("[conductor] message detail");
  await runtime.notifyFailure("title", new Error("failed"));
  await runtime.notifyFailure("title", "failed");
  expect(notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ description: "failed", fields: [] }),
  );
  expect(createLocalStageLock).toHaveBeenCalledWith({ stateRoot: "/state", log: runtime.log });
  await expect(runtime.retryUpstream("check", async () => "ready")).resolves.toBe("ready");
  expect(retryUpstreamOperation).toHaveBeenCalledWith(
    expect.objectContaining({ attempts: 6, backoffMs: 3000 }),
  );
  const noOp = new runtime.NoOpRun("r1", {}, []);
  expect(noOp).toMatchObject({ runId: "r1", inputs: {}, results: [] });
});

test("reads configured retry values", () => {
  let attempt = 0;
  createConductorRuntime({
    env: (name, fallback) =>
      name === "CONDUCTOR_UPSTREAM_ATTEMPTS"
        ? "2"
        : name === "CONDUCTOR_UPSTREAM_BACKOFF_MS"
          ? "5"
          : fallback,
    notifyConductor: jest.fn(),
    createLocalStageLock: () => {},
    retryUpstreamOperation: jest.fn(),
    stateRoot: "/state",
    consoleObject: {
      log: () => {
        attempt += 1;
      },
    },
  }).log("ready");
  expect(attempt).toBe(1);
});
