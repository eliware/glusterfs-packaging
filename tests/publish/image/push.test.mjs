import { expect, jest, test } from "@jest/globals";
import pushImage from "../../../src/publish/image/push.mjs";

test("retries image pushes and stops after success", async () => {
  const runInteractive = jest
    .fn()
    .mockRejectedValueOnce(new Error("temporary"))
    .mockResolvedValueOnce();
  const warn = jest.fn();
  await pushImage("ghcr.io/example/image:v1", "docker", runInteractive, warn);
  expect(runInteractive).toHaveBeenCalledTimes(2);
  expect(warn).toHaveBeenCalledTimes(1);
});

test("returns the final push error after three attempts", async () => {
  const error = new Error("push failed");
  const runInteractive = jest.fn().mockRejectedValue(error);
  await expect(
    pushImage("ghcr.io/example/image:v1", "docker", runInteractive, jest.fn()),
  ).rejects.toBe(error);
  expect(runInteractive).toHaveBeenCalledTimes(3);
});
