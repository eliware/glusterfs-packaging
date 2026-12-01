import { expect, test } from "@jest/globals";
import buildGlusterLifecycleScript from "../../../src/package/smoke/lifecycle-script.mjs";

test("builds the shared service, volume, and file lifecycle checks", () => {
  const script = buildGlusterLifecycleScript({
    packageSetup: "install glusterfs",
    mountPath: "/tmp/gluster-smoke",
    brickPath: "/var/lib/gluster-smoke/brick",
  });
  expect(script).toContain("install glusterfs");
  expect(script).toContain("gluster volume create smokevol");
  expect(script).toContain("/var/lib/gluster-smoke/brick");
  expect(script).toContain("/tmp/gluster-smoke/smoke.txt");
  expect(script).toContain("gluster --mode=script volume delete smokevol");
});
