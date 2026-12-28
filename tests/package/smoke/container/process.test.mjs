import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { test, expect, jest } from "@jest/globals";

const lifecycleJob = jest.fn(async () => ({ stdout: "ok" }));
jest.unstable_mockModule("../../../../src/conductor/kubernetes/lifecycle.mjs", () => ({
  default: lifecycleJob,
}));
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

test("spawns a container and reports its exit code", async () => {
  const child = childProcess();
  spawn.mockReturnValueOnce(child);
  const resultPromise = runContainerProcess({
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

test("reports process errors or missing exit codes", async () => {
  const child = childProcess();
  spawn.mockReturnValueOnce(child);
  const resultPromise = runContainerProcess({
    runtime: "docker",
    image: "image",
    shellArgs: ["-ceu"],
    script: "true",
  });
  child.emit("exit", null);
  await expect(resultPromise).resolves.toEqual({ code: 1, stdout: "", stderr: "" });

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

test("uses a Kubernetes Job in the cluster", async () => {
  process.env.KUBERNETES_SERVICE_HOST = "cluster";
  process.env.IMAGE_DISTRIBUTION = "debian";
  process.env.CONDUCTOR_SMOKE_DISTRIBUTION = "debian";
  try {
    await runContainerProcess({ image: "example", script: "check" });
    expect(lifecycleJob).toHaveBeenCalledTimes(1);
  } finally {
    delete process.env.KUBERNETES_SERVICE_HOST;
    delete process.env.IMAGE_DISTRIBUTION;
    delete process.env.CONDUCTOR_SMOKE_DISTRIBUTION;
  }
});

test.each([
  [undefined, "debian"],
  ["ubuntu", "debian"],
])("rejects missing or conflicting Kubernetes Smoke-3 target %s", async (target, expected) => {
  lifecycleJob.mockClear();
  process.env.KUBERNETES_SERVICE_HOST = "cluster";
  if (target === undefined) delete process.env.IMAGE_DISTRIBUTION;
  else process.env.IMAGE_DISTRIBUTION = target;
  process.env.CONDUCTOR_SMOKE_DISTRIBUTION = expected;
  try {
    expect(() => runContainerProcess({ image: "image", script: "check" })).toThrow(
      "target distribution is missing or conflicting",
    );
    expect(lifecycleJob).not.toHaveBeenCalled();
  } finally {
    delete process.env.KUBERNETES_SERVICE_HOST;
    delete process.env.IMAGE_DISTRIBUTION;
    delete process.env.CONDUCTOR_SMOKE_DISTRIBUTION;
  }
});
