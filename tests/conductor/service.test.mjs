import { afterEach, test, expect, jest } from "@jest/globals";
import path from "node:path";
const repoRoot = "repo";

const defaultRun = jest.fn(async () => {});
const defaultNotifyConductor = jest.fn(async () => {});
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({ run: defaultRun, repoRoot }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({ run: defaultRun, repoRoot }))()["run"],
}));
jest.unstable_mockModule("../../src/discord-notifier/notify.mjs", () => ({
  default: (() => ({
    notifyConductor: defaultNotifyConductor,
  }))()["notifyConductor"],
}));
const { default: runConductorService } = await import("../../src/conductor/service.mjs");

afterEach(() => {
  delete process.env.CONDUCTOR_SERVICE_CONDUCTOR;
  process.exitCode = 0;
  jest.clearAllMocks();
});

const setup = (overrides = {}) => ({
  process: { execPath: "node-test", env: {}, exitCode: 0 },
  console: { log: jest.fn(), error: jest.fn() },
  run: jest.fn(async () => {}),
  notifyConductor: jest.fn(async () => {}),
  conductor: "conductor-test.mjs",
  ...overrides,
});

test("runs dry and wet conductor phases", async () => {
  const input = setup();
  await runConductorService(input);
  expect(input.run).toHaveBeenNthCalledWith(1, "node-test", ["conductor-test.mjs", "--dry-run"], {
    stream: true,
    env: expect.objectContaining({ CONDUCTOR_SERVICE_CHILD: "1" }),
  });
  expect(input.run).toHaveBeenNthCalledWith(2, "node-test", ["conductor-test.mjs", "--wet-run"], {
    stream: true,
    env: expect.objectContaining({ CONDUCTOR_SERVICE_CHILD: "1" }),
  });
  expect(input.console.log).toHaveBeenCalledWith("[conductor-service] wet-run completed");
});

test("uses default dependencies and reports their failures", async () => {
  process.env.CONDUCTOR_SERVICE_CONDUCTOR = "default-conductor.mjs";
  const log = jest.spyOn(console, "log").mockImplementation(() => {});
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  defaultRun.mockRejectedValueOnce(new Error("default failure"));

  await runConductorService();

  expect(defaultRun).toHaveBeenCalledWith(
    process.execPath,
    ["default-conductor.mjs", "--dry-run"],
    {
      stream: true,
      env: expect.objectContaining({ CONDUCTOR_SERVICE_CHILD: "1" }),
    },
  );
  expect(defaultNotifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ title: "Conductor dry-run failed" }),
  );
  expect(process.exitCode).toBe(1);
  expect(log).toHaveBeenCalled();
  expect(error).toHaveBeenCalledWith("[conductor-service] dry-run failed");
});

test("reports a dry-run failure and stops before the wet-run", async () => {
  const input = setup({
    run: jest.fn(async () => {
      throw new Error("preflight failed");
    }),
  });
  await runConductorService(input);
  expect(input.run).toHaveBeenCalledTimes(1);
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Conductor dry-run failed",
      description: "The safety preflight failed; the wet-run was not started.",
      fields: [
        { name: "Phase", value: "dry-run" },
        { name: "Run", value: "unavailable" },
      ],
    }),
  );
  expect(input.notifyConductor).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(input.notifyConductor.mock.calls)).not.toContain("private");
  expect(input.process.exitCode).toBe(1);
});

test("uses the repository conductor path when no override or environment value exists", async () => {
  const input = setup({
    conductor: undefined,
    process: { execPath: "node-test", env: {}, exitCode: 0 },
  });
  await runConductorService(input);
  expect(input.run).toHaveBeenCalledWith(
    "node-test",
    [path.join(repoRoot, "bin/conductor.mjs"), "--dry-run"],
    { stream: true, env: expect.objectContaining({ CONDUCTOR_SERVICE_CHILD: "1" }) },
  );
});

test("reports a wet-run failure and honors the service conductor setting", async () => {
  process.env.CONDUCTOR_SERVICE_CONDUCTOR = "configured-conductor.mjs";
  const input = setup({
    conductor: undefined,
    process: { execPath: "node-test", env: process.env, exitCode: 0 },
    run: jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(
        Object.assign(new Error("token=private".repeat(300000)), {
          stdout: "[conductor] run 6010060781624127488 started\n",
          stderr: "token=private",
        }),
      ),
  });
  await runConductorService(input);
  expect(input.run).toHaveBeenNthCalledWith(
    2,
    "node-test",
    ["configured-conductor.mjs", "--wet-run"],
    { stream: true, env: expect.objectContaining({ CONDUCTOR_SERVICE_CHILD: "1" }) },
  );
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Conductor wet-run failed",
      fields: [
        { name: "Phase", value: "wet-run" },
        { name: "Run", value: "6010060781624127488" },
      ],
      description: "The wet-run process failed after passing the safety preflight.",
    }),
  );
  expect(input.notifyConductor).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(input.notifyConductor.mock.calls)).not.toContain("private");
  expect(input.process.exitCode).toBe(1);
});

test("forwards cancellation and skips the wet run after interruption", async () => {
  const shutdown = new AbortController();
  const input = setup({
    shutdown,
    run: jest.fn(async (_cmd, _args, { signal }) => {
      shutdown.abort(new Error("stop"));
      signal.throwIfAborted();
    }),
  });
  await runConductorService(input);
  expect(input.run).toHaveBeenCalledTimes(1);
  expect(input.run.mock.calls[0][2].signal).toBe(shutdown.signal);
  expect(input.process.exitCode).toBe(1);
});
