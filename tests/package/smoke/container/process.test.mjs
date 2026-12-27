import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { test, expect, jest } from "@jest/globals";

const spawn = jest.fn();
jest.unstable_mockModule("node:child_process", () => ({ spawn }));
const { default: runContainerProcess } =
  await import("../../../../src/package/smoke/container/process.mjs");

function childProcess() {
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  return child;
}

test("spawns a container and captures its output and exit code", async () => {
  const child = childProcess();
  spawn.mockReturnValueOnce(child);
  const resultPromise = runContainerProcess({
    runtime: "podman",
    image: "image@sha256:digest",
    shellArgs: ["-lc"],
    script: "echo smoke",
  });
  child.stdout.write("out");
  child.stderr.write("err");
  child.emit("exit", 3);
  await expect(resultPromise).resolves.toEqual({ code: 3, stdout: "out", stderr: "err" });
  expect(spawn).toHaveBeenCalledWith(
    "podman",
    [
      "run",
      "--rm",
      "--privileged",
      "--entrypoint",
      "bash",
      "image@sha256:digest",
      "-lc",
      "echo smoke",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
});

test("forwards output and reports process errors or missing exit codes", async () => {
  const stdout = jest.fn();
  const stderr = jest.fn();
  const child = childProcess();
  spawn.mockReturnValueOnce(child);
  const resultPromise = runContainerProcess({
    runtime: "docker",
    image: "image",
    shellArgs: ["-ceu"],
    script: "true",
    onStdout: stdout,
    onStderr: stderr,
  });
  child.stdout.write("out");
  child.stderr.write("err");
  child.emit("exit", null);
  await expect(resultPromise).resolves.toEqual({ code: 1, stdout: "out", stderr: "err" });
  expect(stdout).toHaveBeenCalled();
  expect(stderr).toHaveBeenCalled();

  const failedChild = childProcess();
  spawn.mockReturnValueOnce(failedChild);
  const failed = runContainerProcess({
    runtime: "docker",
    image: "image",
    shellArgs: ["-lc"],
    script: "true",
  });
  failedChild.emit("error", new Error("spawn failed"));
  failedChild.emit("exit", 1);
  await expect(failed).resolves.toEqual({ code: 1, stdout: "", stderr: "spawn failed" });
});

test("stops a container smoke process after its time limit", async () => {
  jest.useFakeTimers();
  const child = childProcess();
  child.kill = jest.fn();
  spawn.mockReturnValueOnce(child);
  const resultPromise = runContainerProcess({
    runtime: "docker",
    image: "image",
    shellArgs: ["-lc"],
    script: "true",
    timeoutMs: 10,
  });
  jest.advanceTimersByTime(10);
  expect(child.kill).toHaveBeenCalledWith("SIGTERM");
  child.emit("error", new Error("process did not stop"));
  await expect(resultPromise).resolves.toMatchObject({
    code: 1,
    stderr: "container smoke process timed out after 10 ms",
  });
  child.emit("exit", 1);
  jest.useFakeTimers();
  const stuckChild = childProcess();
  stuckChild.kill = jest.fn();
  spawn.mockReturnValueOnce(stuckChild);
  const stuck = runContainerProcess({
    runtime: "docker",
    image: "image",
    shellArgs: ["-lc"],
    script: "true",
    timeoutMs: 10,
  });
  jest.advanceTimersByTime(10);
  expect(stuckChild.kill).toHaveBeenCalledWith("SIGTERM");
  jest.advanceTimersByTime(5_000);
  expect(stuckChild.kill).toHaveBeenCalledWith("SIGKILL");
  jest.advanceTimersByTime(5_000);
  await expect(stuck).resolves.toMatchObject({ code: 1 });
  jest.useRealTimers();
});
