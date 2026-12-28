import { expect, jest, test } from "@jest/globals";
import signAndVerifyRpmPackages from "../../../src/sign/repository/packages.mjs";

const setup = (overrides = {}) => ({
  versionDir: "/version",
  key: "release-key",
  passphrase: "/secret/passphrase",
  signingEnv: { KEEP: "value" },
  list: jest.fn(async () => ["glusterfs.rpm", "glusterfs-selinux-1.noarch.rpm"]),
  execute: jest.fn(async () => ({ stdout: "Signature: OK", stderr: "" })),
  executeInteractive: jest.fn(async () => {}),
  ...overrides,
});

test("signs all RPMs before verifying them", async () => {
  const order = [];
  const input = setup({
    execute: jest.fn(async () => {
      order.push("verify");
      return { stdout: "Signature: OK", stderr: "" };
    }),
    executeInteractive: jest.fn(async () => {
      order.push("sign");
    }),
  });
  await signAndVerifyRpmPackages(input);
  expect(order).toEqual(["sign", "sign", "verify", "verify"]);
});

test("requires an installable SELinux RPM", async () => {
  await expect(
    signAndVerifyRpmPackages(setup({ list: jest.fn(async () => ["glusterfs.rpm"]) })),
  ).rejects.toThrow("missing installable glusterfs-selinux RPM");
});
