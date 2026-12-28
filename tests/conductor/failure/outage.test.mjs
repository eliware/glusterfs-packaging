import { afterEach, test, expect, jest } from "@jest/globals";
import handleDockerHubOutage from "../../../src/conductor/failure/outage.mjs";

afterEach(() => {
  process.exitCode = 0;
});

test("reports Docker Hub outages", async () => {
  const error = new Error("offline");
  const notifyFailure = jest.fn(async () => {});
  await expect(handleDockerHubOutage({ error, notifyFailure })).resolves.toEqual({
    completedNoOp: false,
  });
  expect(process.exitCode).toBe(1);
  expect(notifyFailure).toHaveBeenCalledWith("Docker Hub preflight failed", error);
});
