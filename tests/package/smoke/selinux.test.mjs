import { expect, test } from "@jest/globals";
import createSelinuxSmokeCheck from "../../../src/package/smoke/selinux.mjs";

test("provides a shell check for the installed Gluster SELinux module", () => {
  const check = createSelinuxSmokeCheck();
  expect(check.script).toContain("semodule -B");
  expect(check.script).toContain("glusterd SELinux module was not loaded");
  expect(check.script).toContain("__SMOKE_SELINUX__");
});

test("reads the SELinux status and detail marker", () => {
  expect(createSelinuxSmokeCheck().parse("__SMOKE_SELINUX__failed|policy rebuild failed")).toEqual({
    status: "failed",
    detail: "policy rebuild failed",
  });
});

test("uses fallback values when the container returns no SELinux marker", () => {
  expect(createSelinuxSmokeCheck().parse("no marker")).toEqual({
    status: "not-tested",
    detail: "test result unavailable",
  });
});
