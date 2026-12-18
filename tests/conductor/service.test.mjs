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
  });
  expect(input.run).toHaveBeenNthCalledWith(2, "node-test", ["conductor-test.mjs", "--wet-run"], {
    stream: true,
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
    },
  );
  expect(defaultNotifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ title: "Conductor dry-run failed" }),
  );
  expect(process.exitCode).toBe(1);
  expect(log).toHaveBeenCalled();
  expect(error).toHaveBeenCalledWith("[conductor-service] dry-run failed: default failure");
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
        { name: "Error", value: "preflight failed" },
      ],
    }),
  );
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
    { stream: true },
  );
});

test("reports a wet-run failure and honors the service conductor setting", async () => {
  process.env.CONDUCTOR_SERVICE_CONDUCTOR = "configured-conductor.mjs";
  const input = setup({
    conductor: undefined,
    process: { execPath: "node-test", env: process.env, exitCode: 0 },
    run: jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("wet failed")),
  });
  await runConductorService(input);
  expect(input.run).toHaveBeenNthCalledWith(
    2,
    "node-test",
    ["configured-conductor.mjs", "--wet-run"],
    { stream: true },
  );
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Conductor wet-run failed",
      description: "The wet-run process failed after passing the safety preflight.",
    }),
  );
  expect(input.process.exitCode).toBe(1);
});
