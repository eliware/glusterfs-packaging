import { expect, test } from "@jest/globals";
import buildGlusterLifecycleScript from "../../../src/package/smoke/lifecycle-script.mjs";

test("builds the shared service, volume, and file lifecycle checks", () => {
  const script = buildGlusterLifecycleScript({
    packageSetup: "install glusterfs",
    mountPath: "/scratch/mounts",
    brickPath: "/scratch/bricks",
  });
  expect(script).toContain("install glusterfs");
  expect(script).toContain("gluster volume create smokevol");
  expect(script).toContain(
    "mkdir -p /run/gluster /var/log/gluster /var/lib/glusterd /scratch/bricks /scratch/mounts",
  );
  expect(script).toContain("/scratch/mounts/smoke.txt");
  expect(script).toContain("gluster --mode=script volume delete smokevol");
});
