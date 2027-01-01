import { test, expect, jest } from "@jest/globals";
const close = jest.fn();
const spawn = jest.fn();
jest.unstable_mockModule("node:fs/promises", () => ({ open: async () => ({ close, fd: 1 }) }));
jest.unstable_mockModule("node:child_process", () => ({ spawn }));
const { default: compile } = await import("../../../../src/conductor/package/jobs/compile.mjs");
test("cancellation prevents local compilation", async () => {
  await expect(compile({ signal: AbortSignal.abort(new Error("cancelled")) })).rejects.toThrow(
    "cancelled",
  );
  expect(spawn).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalled();
});
test.each([
  [0, null],
  [2, null],
  [null, "SIGTERM"],
])("handles local exit %s %s", async (code, reason) => {
  spawn.mockReturnValue({
    once: (event, cb) => {
      if (event === "close") cb(code, reason);
    },
  });
  const result = compile({});
  if (code === 0) await expect(result).resolves.toBeUndefined();
  else await expect(result).rejects.toThrow("RPM build failed");
});
test.each([
  [0, null],
  [42, "ESRCH"],
  [42, "EPERM"],
  [42, null],
])("stops a cancelled process group %s %s", async (pid, code) => {
  const controller = new AbortController();
  const kill = jest.spyOn(process, "kill").mockImplementation(() => {
    if (code) throw Object.assign(new Error("kill"), { code });
  });
  try {
    spawn.mockReturnValue({
      pid,
      once: (event, cb) => {
        if (event === "close") {
          controller.abort(new Error("lost"));
          cb(null, "SIGKILL");
        }
      },
    });
    await expect(compile({ signal: controller.signal })).rejects.toThrow(
      code === "EPERM" ? "kill" : "lost",
    );
  } finally {
    kill.mockRestore();
  }
});
test("rejects a zero exit after the build deadline", async () => {
  jest.useFakeTimers();
  const kill = jest.spyOn(process, "kill").mockImplementation(() => true);
  try {
    spawn.mockReturnValue({
      pid: 42,
      once: (event, callback) => {
        if (event === "close") {
          jest.advanceTimersByTime(3600000);
          callback(0, null);
        }
      },
    });
    await expect(compile({})).rejects.toThrow("timed out");
    expect(kill).toHaveBeenCalledWith(-42, "SIGKILL");
  } finally {
    kill.mockRestore();
    jest.useRealTimers();
  }
});
