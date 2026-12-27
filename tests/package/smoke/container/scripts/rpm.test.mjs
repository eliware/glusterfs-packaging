import { test, expect } from "@jest/globals";
import createRpmSmokeScript from "../../../../../src/package/smoke/container/scripts/rpm.mjs";

test("builds the RPM smoke workload with configured mount paths", () => {
  const smokeMount = "/" + ["tmp", "smoke"].join("/");
  const smokeBrick = "/" + ["var", "lib", "brick"].join("/");
  const script = createRpmSmokeScript({ smokeMount, smokeBrick });
  expect(script).toContain("rpm -q glusterfs glusterfs-server glusterfs-selinux");
  expect(script).toContain(
    `gluster --mode=script volume create smoke $HOSTNAME:${smokeBrick} force`,
  );
  expect(script).toContain(
    `mount -t glusterfs -o backup-volfile-servers=localhost localhost:/smoke ${smokeMount}`,
  );
  expect(script).not.toMatch(/MOUNT_PATH|%BRICK_PATH%/);
});
