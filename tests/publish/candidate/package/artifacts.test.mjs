import { test, expect, jest } from "@jest/globals";
import fn from "../../../../src/publish/candidate/package/artifacts.mjs";
test("publishes RPMs with stable and versioned aliases", async () => {
  const switchTarget = jest.fn();
  const copyRelease = jest.fn(async () => "/target");
  expect(
    await fn({
      env: () => "/proof",
      mode: "stable",
      version: "11.2",
      rpmDir: "/rpms",
      switchTarget,
      copyRelease,
      copyOptional: jest.fn(),
      copyProvenance: jest.fn(),
      releaseTarget: (x) => x,
    }),
  ).toBe("/proof");
  expect(copyRelease).toHaveBeenCalledWith("/rpms", "el10/x86_64/11.2");
  expect(switchTarget.mock.calls).toEqual([
    ["el10/x86_64/11.2", "/target"],
    ["el10/x86_64/stable", "/target"],
  ]);
});
