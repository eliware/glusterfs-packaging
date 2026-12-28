import { expect, jest, test } from "@jest/globals";
import runInstalledPackageLifecycle from "../../../../src/package/smoke/installed/lifecycle.mjs";

test("runs the GlusterFS mount and file lifecycle check", async () => {
  const runInteractive = jest.fn(async () => {});
  await runInstalledPackageLifecycle({
    runInteractive,
    smokeMount: "/tmp/gluster-smoke",
    smokeBrickRoot: "/var/lib/smoke/brick",
  });
  expect(runInteractive).toHaveBeenCalledWith("bash", [
    "-euc",
    expect.stringContaining("gluster volume create smokevol"),
  ]);
  expect(runInteractive.mock.calls[0][1][1]).toContain("/tmp/gluster-smoke/smoke.txt");
});
