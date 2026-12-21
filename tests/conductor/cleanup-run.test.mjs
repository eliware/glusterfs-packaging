import { test, expect, jest } from "@jest/globals";
import cleanupConductorRun from "../../src/conductor/cleanup-run.mjs";

const setup = (overrides = {}) => ({
  conductorStatus: { stop: jest.fn() },
  statusDirectory: "/status",
  rm: jest.fn(async () => {}),
  repositoryCommitScript: "/repo/commit.mjs",
  dryRun: false,
  skipPublication: false,
  completedNoOp: false,
  completedSuccessfully: true,
  run: jest.fn(async () => {}),
  log: jest.fn(),
  notifyFailure: jest.fn(async () => {}),
  lockDir: "/state/lock",
  ...overrides,
});

test("stops status and commits completed publication state", async () => {
  const input = setup();
  await cleanupConductorRun(input);
  expect(input.conductorStatus.stop).toHaveBeenCalled();
  expect(input.run).toHaveBeenCalledWith("node", ["/repo/commit.mjs"], {
    stream: true,
    silent: true,
  });
  expect(input.rm).toHaveBeenCalledTimes(2);
});

test("skips commit for dry, incomplete, or unpublished runs", async () => {
  for (const flags of [
    { dryRun: true },
    { skipPublication: true },
    { completedSuccessfully: false },
    { repositoryCommitScript: "" },
  ]) {
    const input = setup(flags);
    await cleanupConductorRun(input);
    expect(input.run).not.toHaveBeenCalled();
  }
});

test("retries publication for a no-op run", async () => {
  const input = setup({ completedNoOp: true, completedSuccessfully: false });
  await cleanupConductorRun(input);
  expect(input.run).toHaveBeenCalled();
});

test("reports commit failures and removes the lock", async () => {
  process.exitCode = 0;
  const input = setup({
    run: async () => {
      throw new Error("push failed");
    },
    statusDirectory: "",
  });
  await cleanupConductorRun(input);
  expect(input.notifyFailure).toHaveBeenCalledWith(
    "Repository commit/push failed",
    expect.any(Error),
  );
  expect(input.rm).toHaveBeenCalledTimes(1);
  expect(process.exitCode).toBe(1);
  process.exitCode = 0;
});

test("cleans the lock when status tracking is absent", async () => {
  const input = setup({ conductorStatus: null, statusDirectory: "" });
  await cleanupConductorRun(input);
  expect(input.rm).toHaveBeenCalledTimes(1);
  expect(input.rm).toHaveBeenCalledWith("/state/lock", { recursive: true, force: true });
});

test("removes the lock when status cleanup fails", async () => {
  const input = setup({
    conductorStatus: {
      stop: () => {
        throw new Error("stop failed");
      },
    },
  });
  await expect(cleanupConductorRun(input)).rejects.toThrow("stop failed");
  expect(input.run).toHaveBeenCalled();
  expect(input.rm).toHaveBeenCalledWith("/state/lock", { recursive: true, force: true });
});
