import { test, expect, jest } from "@jest/globals";
import fn from "../../../src/publish/package-candidate/signing.mjs";
test("signs an unsigned RPM tree once", async () => {
  const executeInteractive = jest.fn();
  for (const signed of [false, true])
    await fn({
      candidateRoot: "/root",
      rpmDir: "/rpm",
      root: "/repo",
      executeInteractive,
      diagnostic: jest.fn(),
      signed,
    });
  expect(executeInteractive).toHaveBeenCalledTimes(1);
  expect(executeInteractive.mock.calls[0][1]).toEqual([
    "/repo/bin/sign-repository.mjs",
    "/rpm",
    "/root/rpm-stable",
  ]);
});
