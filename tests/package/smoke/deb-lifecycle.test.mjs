import { expect, test } from "@jest/globals";
import buildDebSmokeLifecycle from "../../../src/package/smoke/deb-lifecycle.mjs";

test("builds Debian repository and local package setup with the shared lifecycle", () => {
  const script = buildDebSmokeLifecycle({ mountPath: "/mount", brickPath: "/brick" });
  expect(script).toContain("Dir::Etc::sourceparts=-");
  expect(script).toContain("file:/repo stable main");
  expect(script).not.toContain("trusted=yes");
  expect(script).toContain("dpkg-query -W glusterfs-server");
});
