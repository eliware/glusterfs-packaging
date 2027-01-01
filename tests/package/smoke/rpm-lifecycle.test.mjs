import { expect, test } from "@jest/globals";
import script from "../../../src/package/smoke/rpm-lifecycle.mjs";
test("requires the trusted fingerprint and signed staged metadata in a clean root", () => {
  expect(() => script({ fingerprint: "unknown" })).toThrow("fingerprint");
  const body = script({ fingerprint: "A".repeat(40) });
  for (const option of [
    "--installroot=",
    "staged.gpgcheck=1",
    "staged.repo_gpgcheck=1",
    "gpg --verify",
    "sha256sum --strict",
    "chroot",
    "check-update",
  ])
    expect(body).toContain(option);
  expect(body).not.toContain("/dev/fuse");
});
