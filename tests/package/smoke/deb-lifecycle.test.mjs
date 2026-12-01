import { expect, test } from "@jest/globals";
import buildDebSmokeLifecycle from "../../../src/package/smoke/deb-lifecycle.mjs";

test("builds Debian repository and local package setup with the shared lifecycle", () => {
  const script = buildDebSmokeLifecycle({ mountPath: "/mount", brickPath: "/brick" });
  expect(script).toContain("apt-get update");
  expect(script).toContain("file:/repo stable main");
  expect(script).toContain("find /repo -type f -name '*.deb'");
  expect(script).toContain("dpkg-query -W glusterfs-server");
  expect(script).toContain("mount -t glusterfs");
});
