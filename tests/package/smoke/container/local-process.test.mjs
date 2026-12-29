import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { afterEach, test, expect, jest } from "@jest/globals";

const spawn = jest.fn();
jest.unstable_mockModule("node:child_process", () => ({ spawn }));
const { default: runLocalContainerProcess } =
  await import("../../../../src/package/smoke/container/local-process.mjs");

function childProcess() {
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  return child;
}

afterEach(() => {
  spawn.mockReset();
  jest.useRealTimers();
});

test("spawns a container and reports its exit code", async () => {
  const child = childProcess();
  spawn.mockReturnValueOnce(child);
  const resultPromise = runLocalContainerProcess({
    runtime: "podman",
    image: "image@sha256:digest",
    shellArgs: ["-lc"],
    script: "echo smoke",
  });
  child.emit("exit", 3);
  await expect(resultPromise).resolves.toEqual({ code: 3, stdout: "", stderr: "" });
  expect(spawn).toHaveBeenCalledWith(
    "podman",
    [
      "run",
      "--rm",
      "--network",
      "none",
      "--device=/dev/fuse",
      "--cap-drop=ALL",
      "--cap-add=SYS_ADMIN",
      "--cap-add=DAC_OVERRIDE",
      "--security-opt=no-new-privileges",
      "--entrypoint",
      "bash",
      "image@sha256:digest",
      "-lc",
      "echo smoke",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
});

test("reports process errors or missing exit codes", async () => {
  const child = childProcess();
  spawn.mockReturnValueOnce(child);
  const resultPromise = runLocalContainerProcess({
    runtime: "docker",
    image: "image",
    shellArgs: ["-ceu"],
    script: "true",
  });
  child.emit("exit", null);
  await expect(resultPromise).resolves.toEqual({ code: 1, stdout: "", stderr: "" });

  const failedChild = childProcess();
  spawn.mockReturnValueOnce(failedChild);
  const failed = runLocalContainerProcess({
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
  const resultPromise = runLocalContainerProcess({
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
  jest.useRealTimers();

  jest.useFakeTimers();
  const stuckChild = childProcess();
  stuckChild.kill = jest.fn();
  spawn.mockReturnValueOnce(stuckChild);
  const stuck = runLocalContainerProcess({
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
});
