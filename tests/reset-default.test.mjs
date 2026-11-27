import { test, expect, jest } from "@jest/globals";
const execFile = jest.fn((...args) => {
  const callback = args.at(-1);
  callback(null, { stdout: "inactive\n" });
});
jest.unstable_mockModule("node:child_process", () => ({ execFile }));
const { default: resetDefault } = await import("../src/reset-default.mjs");

const directory = (name) => ({ name, isDirectory: () => true });
const setup = (overrides = {}) => {
  const calls = [];
  const dependencies = {
    argv: ["node", "reset-default", "--force"],
    environment: {
      RESET_PUBLICATION_ROOT: "/publish",
      RESET_WORKSPACE_ROOT: "/work",
      RESET_CONDUCTOR_ROOT: "/conductor",
      RESET_CLEAR_CCACHE: "0",
    },
    repoRoot: "/repo",
    execPath: "/node",
    execute: jest.fn(async (command, args) => {
      calls.push(["execute", command, args]);
      return command === "systemctl" && args[0] === "is-active"
        ? { stdout: "inactive\n" }
        : { stdout: "" };
    }),
    copy: jest.fn(async (...args) => calls.push(["copy", ...args])),
    makeDirectory: jest.fn(async (...args) => calls.push(["mkdir", ...args])),
    read: jest.fn(async () => "{}"),
    list: jest.fn(async (path) => {
      if (path === "/publish/.generations") return [directory("old")];
      if (path === "/work") return [directory("conductor"), directory("temporary")];
      if (path === "/work/conductor") return [directory("workspaces"), directory("state")];
      if (path === "/work/conductor/workspaces")
        return [directory("epel10-stable"), directory("unknown")];
      if (path === "/work/conductor/workspaces/epel10-stable")
        return [directory("ccache"), directory("build")];
      return [];
    }),
    remove: jest.fn(async (...args) => calls.push(["rm", ...args])),
    write: jest.fn(async (...args) => calls.push(["write", ...args])),
    log: jest.fn(),
    errorLog: jest.fn(),
    exit: jest.fn(),
    ...overrides,
  };
  return { calls, dependencies };
};

test("warns and exits before resetting without force", async () => {
  const { dependencies } = setup({ argv: ["node", "reset-default"] });
  await resetDefault(dependencies);
  expect(dependencies.exit).toHaveBeenCalledWith(2);
  expect(dependencies.errorLog).toHaveBeenCalledWith(expect.stringContaining("removes"));
  expect(dependencies.execute).not.toHaveBeenCalled();
});

test("restores seed metadata and cleans only configured workspace state", async () => {
  const { calls, dependencies } = setup();
  await resetDefault(dependencies);
  expect(dependencies.execute).toHaveBeenCalledWith("systemctl", [
    "stop",
    "gluster-packaging.timer",
  ]);
  expect(dependencies.read).toHaveBeenCalledTimes(4);
  expect(dependencies.write).toHaveBeenCalledWith(
    "/conductor/state.json",
    expect.stringContaining('"checkpoints": {}'),
  );
  expect(calls).toContainEqual([
    "rm",
    "/work/conductor/workspaces/unknown",
    { recursive: true, force: true },
  ]);
  expect(dependencies.log).toHaveBeenCalledWith(expect.stringContaining("ccache was preserved"));
});

test("clears lane caches and rejects an active conductor", async () => {
  const clear = setup({
    environment: {
      RESET_PUBLICATION_ROOT: "/publish",
      RESET_WORKSPACE_ROOT: "/work",
      RESET_CONDUCTOR_ROOT: "/conductor",
      RESET_CLEAR_CCACHE: "1",
    },
  });
  await resetDefault(clear.dependencies);
  expect(clear.calls).toContainEqual([
    "rm",
    "/work/conductor/workspaces/epel10-stable/ccache",
    { recursive: true, force: true },
  ]);
  expect(clear.dependencies.log).toHaveBeenCalledWith(
    expect.stringContaining("ccache was cleared"),
  );
  const active = setup({
    execute: jest.fn(async (_command, args) =>
      args[0] === "is-active" ? { stdout: "active\n" } : { stdout: "" },
    ),
  });
  await expect(resetDefault(active.dependencies)).rejects.toThrow("conductor is active");
});

test("requires all reset roots before running commands", async () => {
  const { dependencies } = setup({ environment: {} });
  await expect(resetDefault(dependencies)).rejects.toThrow("RESET_PUBLICATION_ROOT");
  expect(dependencies.execute).not.toHaveBeenCalled();
});

test("uses default dependencies and treats an inactive service check error as stopped", async () => {
  const { dependencies } = setup({ execute: undefined });
  execFile.mockImplementation((...args) => {
    const callback = args.at(-1);
    if (args[1][0] === "is-active") callback(new Error("service is inactive"));
    else callback(null, { stdout: "" });
  });
  await resetDefault(dependencies);
  expect(execFile).toHaveBeenCalledWith(
    "systemctl",
    ["stop", "gluster-packaging.timer"],
    expect.any(Function),
  );
  const originalArgs = process.argv;
  const originalExit = process.exit;
  const originalError = console.error;
  process.argv = ["node", "reset-default"];
  process.exit = jest.fn();
  console.error = jest.fn();
  try {
    await resetDefault();
    expect(process.exit).toHaveBeenCalledWith(2);
  } finally {
    process.argv = originalArgs;
    process.exit = originalExit;
    console.error = originalError;
  }
});
