import { PassThrough } from "node:stream";
import { EventEmitter } from "node:events";
import { afterEach, test, expect, jest } from "@jest/globals";

const spawn = jest.fn();
const createWriteStream = jest.fn();
const execFileAsync = jest.fn();
const trace = jest.fn(async () => {});
jest.unstable_mockModule("node:child_process", () => ({ spawn }));
jest.unstable_mockModule("node:fs", () => ({ createWriteStream }));
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({ execFileAsync }));
jest.unstable_mockModule("../../src/lib/trace.mjs", () => ({ default: trace }));
const { default: run } = await import("../../src/lib/run.mjs");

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
  execFileAsync.mockReset();
  trace.mockClear();
  jest.restoreAllMocks();
});

test("captures output from a normal command", async () => {
  execFileAsync.mockResolvedValueOnce({ stdout: "built", stderr: "notice" });
  await expect(run("build-tool", ["--check"], { capture: true })).resolves.toEqual({
    stdout: "built",
    stderr: "notice",
  });
  expect(execFileAsync).toHaveBeenCalledWith(
    "build-tool",
    ["--check"],
    expect.objectContaining({ maxBuffer: 64 * 1024 * 1024 }),
  );
});

test("omits sensitive command output from traces", async () => {
  execFileAsync.mockResolvedValueOnce({ stdout: "private-token", stderr: "" });
  await expect(
    run("gh", ["auth", "token"], { capture: true, sensitive: true }),
  ).resolves.toMatchObject({ stdout: "private-token" });
  expect(trace).toHaveBeenCalledWith(
    "command-end",
    expect.objectContaining({ stdout: "", stderr: "" }),
  );
  execFileAsync.mockRejectedValueOnce(
    Object.assign(new Error("private-token"), { stdout: "private-token" }),
  );
  await expect(run("gh", ["auth", "token"], { sensitive: true })).rejects.toThrow();
  expect(trace).toHaveBeenCalledWith(
    "command-end",
    expect.objectContaining({ stdout: "", stderr: "", error: "sensitive command failed" }),
  );
});

test("keeps command arguments and working paths out of traces", async () => {
  execFileAsync.mockResolvedValueOnce({ stdout: "built", stderr: "" });
  await run("build-tool", ["--tlskey", "/private/client-key.pem"], {
    capture: true,
    cwd: "/private/workspace",
  });
  expect(trace).toHaveBeenCalledWith("command-start", { command: "build-tool" });
  expect(trace).toHaveBeenCalledWith(
    "command-end",
    expect.not.objectContaining({ args: expect.anything(), cwd: expect.anything() }),
  );
});

test("writes normal command output when capture is disabled", async () => {
  const stdout = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
  const stderr = jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  execFileAsync.mockResolvedValueOnce({ stdout: "built", stderr: "notice" });
  await expect(run("build-tool")).resolves.toEqual({ stdout: "built", stderr: "notice" });
  expect(stdout).toHaveBeenCalledWith("built");
  expect(stderr).toHaveBeenCalledWith("notice");
});

test("records failed normal commands before rethrowing", async () => {
  const error = Object.assign(new Error("tool failed"), { code: 3 });
  execFileAsync.mockRejectedValueOnce(error);
  await expect(run("build-tool", [], { cwd: "/workspace", timeout: 50 })).rejects.toBe(error);
  expect(trace).toHaveBeenCalledWith(
    "command-end",
    expect.objectContaining({ exitCode: 3, stdout: "", stderr: "", error: "tool failed" }),
  );
});

test("passes cancellation signals to normal child processes", async () => {
  const controller = new AbortController();
  execFileAsync.mockResolvedValueOnce({ stdout: "", stderr: "" });
  await run("build-tool", [], { signal: controller.signal });
  expect(execFileAsync).toHaveBeenCalledWith(
    "build-tool",
    [],
    expect.objectContaining({ signal: controller.signal }),
  );
});

test("does not write empty output from a normal command", async () => {
  const stdout = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
  const stderr = jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  execFileAsync.mockResolvedValueOnce({ stdout: "", stderr: "" });
  await expect(run("quiet-tool")).resolves.toEqual({ stdout: "", stderr: "" });
  expect(stdout).not.toHaveBeenCalled();
  expect(stderr).not.toHaveBeenCalled();
});

test("captures streamed output and writes it to the process streams", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const stdout = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
  const stderr = jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  const result = run("stream-tool", ["--watch"], { stream: true });
  child.stdout.emit("data", "out\n");
  child.stderr.emit("data", "warn\n");
  child.emit("close", 0, null);
  await expect(result).resolves.toEqual({ stdout: "out\n", stderr: "warn\n" });
  expect(stdout).toHaveBeenCalledWith("out\n");
  expect(stderr).toHaveBeenCalledWith("warn\n");
});

test("streams silently to a log and omits captured output", async () => {
  const child = createChild();
  const logStream = new PassThrough();
  logStream.resume();
  jest.spyOn(logStream, "write");
  jest.spyOn(logStream, "end");
  spawn.mockReturnValueOnce(child);
  createWriteStream.mockReturnValueOnce(logStream);
  const stdout = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
  const stderr = jest.spyOn(process.stderr, "write").mockImplementation(() => true);
  const result = run("stream-tool", [], {
    stream: true,
    logFile: "/state/run.log",
    silent: true,
    captureStream: false,
  });
  logStream.emit("open");
  await new Promise((resolve) => process.nextTick(resolve));
  child.stdout.emit("data", "out");
  child.stderr.emit("data", "warn");
  child.emit("close", 0, null);
  await expect(result).resolves.toEqual({ stdout: "", stderr: "" });
  expect(logStream.write).toHaveBeenNthCalledWith(1, "out");
  expect(logStream.write).toHaveBeenNthCalledWith(2, "warn");
  expect(logStream.end).toHaveBeenCalled();
  expect(stdout).not.toHaveBeenCalled();
  expect(stderr).not.toHaveBeenCalled();
});

test("passes cancellation signals to streamed child processes", async () => {
  const child = createChild();
  const controller = new AbortController();
  spawn.mockReturnValueOnce(child);
  const result = run("stream-tool", [], { stream: true, signal: controller.signal });
  expect(spawn).toHaveBeenCalledWith(
    "stream-tool",
    [],
    expect.objectContaining({ signal: controller.signal }),
  );
  child.emit("close", 0, null);
  await expect(result).resolves.toEqual({ stdout: "", stderr: "" });
});

test("rejects streamed command failures with captured stderr", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const result = run("stream-tool", [], { stream: true, silent: true });
  child.stderr.emit("data", " failed \n");
  child.emit("close", 2, null);
  await expect(result).rejects.toMatchObject({
    message: "stream-tool exited with 2: failed",
    code: 2,
    signal: null,
    stderr: " failed \n",
  });
});

test("uses the signal when a streamed command exits without a code", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const result = run("stream-tool", [], { stream: true, silent: true });
  child.emit("close", null, "SIGTERM");
  await expect(result).rejects.toMatchObject({ message: "stream-tool exited with SIGTERM" });
});

test("rejects when the streamed process cannot start", async () => {
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  const result = run("missing-tool", [], { stream: true, silent: true });
  child.emit("error", new Error("spawn failed"));
  await expect(result).rejects.toThrow("spawn failed");
});

test("closes the log when a streamed process cannot start", async () => {
  const child = createChild();
  const log = new PassThrough();
  log.resume();
  jest.spyOn(log, "end");
  spawn.mockReturnValueOnce(child);
  createWriteStream.mockReturnValueOnce(log);
  const result = run("missing-tool", [], { stream: true, logFile: "/log" });
  log.emit("open");
  await new Promise((resolve) => process.nextTick(resolve));
  child.emit("error", new Error("spawn failed"));
  await expect(result).rejects.toThrow("spawn failed");
  expect(log.end).toHaveBeenCalled();
});

test("returns the Skopeo diagnostic without secrets in errors or traces", async () => {
  const stderr = "no descriptor found token=private";
  execFileAsync.mockRejectedValueOnce(Object.assign(new Error("command failed"), { stderr }));
  await expect(run("skopeo")).rejects.toThrow("no descriptor found token=[REDACTED]");
  expect(JSON.stringify(trace.mock.calls)).not.toContain("private");
  execFileAsync.mockRejectedValueOnce(new Error("missing tool"));
  await expect(run("skopeo")).rejects.toThrow("missing tool");
});
test("rejects log open failures before spawning the client", async () => {
  const log = new PassThrough();
  createWriteStream.mockReturnValueOnce(log);
  const task = run("tool", [], { stream: true, logFile: "log" });
  log.emit("error", new Error("blocked"));
  await expect(task).rejects.toMatchObject({ logOpenFailed: true });
  expect(spawn).not.toHaveBeenCalled();
});
test("reports a failed log after the client closes", async () => {
  const log = new PassThrough();
  const child = createChild();
  spawn.mockReturnValueOnce(child);
  createWriteStream.mockReturnValueOnce(log);
  const task = run("tool", [], { stream: true, logFile: "log", silent: true });
  log.emit("open");
  await new Promise((resolve) => process.nextTick(resolve));
  log.destroy(new Error("full"));
  child.stdout.emit("data", "more");
  child.emit("close", 0, null);
  await expect(task).rejects.toThrow("full");
});
