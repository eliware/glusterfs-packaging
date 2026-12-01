import { expect, jest, test } from "@jest/globals";
import path from "node:path";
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

test.each(["/secret/passphrase", ""])("signs and verifies package RPMs", async (passphrase) => {
  const input = setup({ passphrase });
  await signAndVerifyRpmPackages(input);
  expect(input.executeInteractive).toHaveBeenCalledTimes(2);
  expect(input.executeInteractive).toHaveBeenCalledWith(
    "rpmsign",
    expect.arrayContaining([path.join("/version", "glusterfs.rpm")]),
    expect.objectContaining({ env: input.signingEnv }),
  );
  expect(input.execute).toHaveBeenCalledTimes(2);
});

test("requires an installable SELinux RPM", async () => {
  await expect(
    signAndVerifyRpmPackages(setup({ list: jest.fn(async () => ["glusterfs.rpm"]) })),
  ).rejects.toThrow("missing installable glusterfs-selinux RPM");
});

test("rejects a failed package signature check", async () => {
  await expect(
    signAndVerifyRpmPackages(
      setup({ execute: jest.fn(async () => ({ stdout: "Signature: BAD", stderr: "" })) }),
    ),
  ).rejects.toThrow("RPM signature missing or invalid: glusterfs.rpm");
});
