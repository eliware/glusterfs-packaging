import { expect, test } from "@jest/globals";
import buildRpmSmokeLifecycle from "../../../src/package/smoke/rpm-lifecycle.mjs";

test("builds RPM repository installation with SELinux checks and shared lifecycle", () => {
  const script = buildRpmSmokeLifecycle({
    mountPath: "/mount",
    brickPath: "/brick",
    repositorySetup: "dnf config-manager --add-repo test.repo",
    selinuxCheck: "getenforce",
    gpgCheck: "0",
  });
  expect(script).toContain("export LANG=C");
  expect(script).toContain("dnf config-manager --add-repo test.repo");
  expect(script).toContain("gpgcheck=0");
  expect(script).toContain("repo_gpgcheck=0");
  expect(script).toContain("getenforce");
  expect(script).toContain("gluster volume create smokevol");
});

test("verifies the signed local RPM repository", () => {
  const script = buildRpmSmokeLifecycle({
    mountPath: "/mount",
    brickPath: "/brick",
    repositorySetup: "",
    selinuxCheck: "",
    gpgCheck: "1",
  });
  expect(script).toContain("rpm --import /repo/RPM-GPG-KEY-ELIWARE-GLUSTER");
  expect(script).toContain("gpgkey=file:///repo/RPM-GPG-KEY-ELIWARE-GLUSTER");
  expect(script).toContain("repo_gpgcheck=1");
});
