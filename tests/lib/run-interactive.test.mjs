import { EventEmitter } from "node:events";
import { afterEach, test, expect, jest } from "@jest/globals";

const spawn = jest.fn();
const createWriteStream = jest.fn();
const trace = jest.fn(async () => {});
jest.unstable_mockModule("node:child_process", () => ({ spawn }));
jest.unstable_mockModule("node:fs", () => ({ createWriteStream }));
jest.unstable_mockModule("../../src/lib/trace.mjs", () => ({ default: trace }));
const { default: runInteractive } = await import("../../src/lib/run-interactive.mjs");

const createChild = () => {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { write: jest.fn(), end: jest.fn() };
  return child;
};

afterEach(() => {
  spawn.mockReset();
  createWriteStream.mockReset();
  trace.mockClear();
  jest.restoreAllMocks();
});

test("runs with inherited output when filtering is disabled", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const result = runInteractive("interactive-tool");
  expect(spawn).toHaveBeenCalledWith(
    "interactive-tool",
    [],
    expect.objectContaining({ stdio: "inherit" }),
  );
  child.emit("exit", 0, null);
  await expect(result).resolves.toEqual({ stdout: "", stderr: "" });
});

test("pipes input to an unfiltered process", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const result = runInteractive("interactive-tool", ["--apply"], { input: "approve\n" });
  expect(spawn).toHaveBeenCalledWith(
    "interactive-tool",
    ["--apply"],
    expect.objectContaining({ stdio: ["pipe", "inherit", "inherit"] }),
  );
  expect(child.stdin.write).toHaveBeenCalledWith("approve\n");
  expect(child.stdin.end).toHaveBeenCalled();
  child.emit("exit", 0, null);
  await expect(result).resolves.toEqual({ stdout: "", stderr: "" });
});

test("passes an abort signal to the child process", async () => {
  const child = createChild();
  const controller = new AbortController();
  spawn.mockReturnValueOnce(child);
  const result = runInteractive("interactive-tool", [], { signal: controller.signal });
  expect(spawn).toHaveBeenCalledWith(
    "interactive-tool",
    [],
    expect.objectContaining({ signal: controller.signal }),
  );
  child.emit("exit", 0, null);
  await expect(result).resolves.toEqual({ stdout: "", stderr: "" });
});

test("filters lines, logs raw chunks, and flushes trailing output", async () => {
  const child = createChild();
  const logStream = { write: jest.fn(), end: jest.fn((finish) => finish()) };
  spawn.mockReturnValueOnce(child);
  createWriteStream.mockReturnValueOnce(logStream);
  const stdout = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
  const stderr = jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  const result = runInteractive("interactive-tool", [], {
    suppress: [/skip/],
    input: "data",
    logFile: "/state/interactive.log",
  });
  child.stdout.emit("data", Buffer.from("keep\nskip this\ntail"));
  child.stderr.emit("data", Buffer.from("warning\nlast-warning"));
  child.emit("exit", 0, null);
  await expect(result).resolves.toEqual({ stdout: "tail", stderr: "last-warning" });
  expect(logStream.write).toHaveBeenCalledTimes(2);
  expect(logStream.end).toHaveBeenCalled();
  expect(stdout).toHaveBeenCalledWith("keep\n");
  expect(stdout).toHaveBeenCalledWith("tail");
  expect(stderr).toHaveBeenCalledWith("warning\n");
  expect(stderr).toHaveBeenCalledWith("last-warning");
});

test("does not print filtered output when silent mode is enabled", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const stdout = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
  const result = runInteractive("interactive-tool", [], { silent: true });
  child.stdout.emit("data", Buffer.from("quiet\n"));
  child.emit("exit", 0, null);
  await expect(result).resolves.toEqual({ stdout: "", stderr: "" });
  expect(stdout).not.toHaveBeenCalled();
});

test("attaches output buffers when a streamed process cannot start", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const result = runInteractive("missing-tool", [], { silent: true });
  child.stderr.emit("data", Buffer.from("setup failed"));
  const error = new Error("spawn failed");
  child.emit("error", error);
  await expect(result).rejects.toMatchObject({
    message: "spawn failed",
    command: "missing-tool",
    args: [],
    stderr: "setup failed",
  });
});

test("closes the log when an interactive process cannot start", async () => {
  const child = createChild();
  const log = { end: jest.fn((finish) => finish()) };
  spawn.mockReturnValueOnce(child);
  createWriteStream.mockReturnValueOnce(log);
  const result = runInteractive("missing-tool", [], { logFile: "/log" });
  child.emit("error", new Error("spawn failed"));
  await expect(result).rejects.toThrow("spawn failed");
  expect(log.end).toHaveBeenCalled();
});

test("reports long stderr tails when a filtered process exits unsuccessfully", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const stderr = jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  const result = runInteractive("interactive-tool", ["--check"], { logFile: "/state/run.log" });
  const output = `prefix${"x".repeat(4500)}`;
  child.stderr.emit("data", Buffer.from(output));
  child.emit("exit", 4, null);
  await expect(result).rejects.toMatchObject({
    message: expect.stringContaining(`${"x".repeat(4000)} (last 4000 characters)`),
    code: 4,
    stderr: output,
  });
  expect(stderr).toHaveBeenCalledWith(output);
});

test("uses stdout when stderr is empty and uses a signal without an exit code", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const result = runInteractive("interactive-tool", [], { silent: true });
  child.stdout.emit("data", Buffer.from("failure detail"));
  child.emit("exit", 2, null);
  await expect(result).rejects.toMatchObject({
    message: "interactive-tool exited with 2: failure detail",
  });

  const stopped = createChild();
  spawn.mockReturnValueOnce(stopped);
  const stoppedResult = runInteractive("interactive-tool", [], { silent: true });
  stopped.emit("exit", null, "SIGTERM");
  await expect(stoppedResult).rejects.toMatchObject({
    message: "interactive-tool exited with SIGTERM",
    signal: "SIGTERM",
  });
});
