import { afterEach, expect, jest, test } from "@jest/globals";

const acquire = jest.fn(async () => {});
const remove = jest.fn(async () => {});
jest.unstable_mockModule("../../../src/lib/env.mjs", () => ({
  default: (() => ({ env: (_name, fallback) => fallback }))()["env"],
}));
jest.unstable_mockModule("../../../src/conductor/acquire-run-lock.mjs", () => ({
  default: acquire,
}));
jest.unstable_mockModule("node:fs/promises", () => ({
  mkdir: jest.fn(),
  readFile: jest.fn(),
  writeFile: jest.fn(),
  rm: remove,
}));
const { default: createLocalStageLock } = await import("../../../src/conductor/stage/lock.mjs");

afterEach(() => {
  acquire.mockReset().mockResolvedValue(undefined);
  remove.mockClear();
  jest.useRealTimers();
});

test("serializes each stage and releases locks after failure", async () => {
  const withLock = createLocalStageLock({ stateRoot: "/state", log: jest.fn() });
  let release;
  const first = withLock(
    "same",
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const second = withLock("same", async () => {
    throw new Error("failed");
  });
  const failure = expect(second).rejects.toThrow("failed");
  const recovery = withLock("same", async () => "recovered");
  await withLock("other", async () => {});
  expect(acquire).toHaveBeenCalledTimes(2);
  release("done");
  await expect(first).resolves.toBe("done");
  await failure;
  expect(remove).toHaveBeenCalledTimes(3);
  await expect(recovery).resolves.toBe("recovered");
});

test.each(["another conductor run is already active", "conductor lock is being initialized"])(
  "waits for %s",
  async (message) => {
    jest.useFakeTimers();
    acquire.mockRejectedValueOnce(new Error(message));
    const log = jest.fn();
    const pending = createLocalStageLock({ stateRoot: "/state", log })(
      "images",
      async () => "done",
    );
    await jest.advanceTimersByTimeAsync(1000);
    await expect(pending).resolves.toBe("done");
    expect(log).toHaveBeenCalledWith("images lock waiting");
  },
);

test("propagates unexpected acquisition errors", async () => {
  acquire.mockRejectedValueOnce(new Error("denied"));
  await expect(
    createLocalStageLock({ stateRoot: "/state", log: jest.fn() })("images", async () => {}),
  ).rejects.toThrow("denied");
  expect(remove).not.toHaveBeenCalled();
});

test("stops waiting when a stage lock has no owner", async () => {
  jest.useFakeTimers();
  acquire.mockRejectedValue(new Error("conductor lock is being initialized"));
  const pending = createLocalStageLock({ stateRoot: "/state", log: jest.fn() })(
    "images",
    async () => {},
  );
  const failure = expect(pending).rejects.toThrow("stage lock has no owner");
  await jest.advanceTimersByTimeAsync(121000);
  await failure;
});
