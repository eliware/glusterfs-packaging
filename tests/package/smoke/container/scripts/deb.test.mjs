import { test, expect } from "@jest/globals";
import createDebSmokeScript from "../../../../../src/package/smoke/container/scripts/deb.mjs";

test("builds the DEB smoke workload with configured mount paths", () => {
  const smokeMount = "/" + ["tmp", "smoke"].join("/");
  const smokeBrick = "/" + ["var", "lib", "brick"].join("/");
  const script = createDebSmokeScript({ smokeMount, smokeBrick });
  expect(script).toContain("dpkg-query --show glusterfs-client glusterfs-server");
  expect(script).toContain(`gluster volume create smoke "$HOSTNAME:${smokeBrick}" force`);
  expect(script).toContain(`test "$(cat ${smokeMount}/check)" = 'updated value'`);
  expect(script).not.toMatch(/MOUNT_PATH|%BRICK_PATH%/);
});
