import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import signRpmRepositoryArtifacts from "../../../src/sign/repository/artifacts.mjs";

const setup = (overrides = {}) => ({
  versionDir: "/version",
  key: "release-key",
  passphrase: "/secret/passphrase",
  signingEnv: { KEEP: "value" },
  list: jest.fn(async () => ["glusterfs.rpm", "glusterfs-selinux-1.noarch.rpm"]),
  execute: jest.fn(async (command) =>
    command === "rpm"
      ? { stdout: "Signature: OK", stderr: "" }
      : command === "sha256sum"
        ? { stdout: "checksums\n" }
        : { stdout: "" },
  ),
  executeInteractive: jest.fn(async () => {}),
  write: jest.fn(async () => {}),
  ...overrides,
});

test("signs and verifies RPMs before updating repository metadata", async () => {
  const input = setup();
  await signRpmRepositoryArtifacts(input);
  expect(input.executeInteractive).toHaveBeenCalledWith(
    "rpmsign",
    expect.arrayContaining([
      "--addsign",
      "--key-id",
      "release-key",
      path.join("/version", "glusterfs.rpm"),
    ]),
    expect.objectContaining({ env: input.signingEnv }),
  );
  expect(input.execute).toHaveBeenCalledWith("rpm", ["--checksig", "--verbose", "glusterfs.rpm"], {
    cwd: "/version",
    capture: true,
  });
  expect(input.write).toHaveBeenCalledWith(path.join("/version", "SHA256SUMS"), "checksums\n");
  expect(input.executeInteractive).toHaveBeenCalledWith("createrepo_c", ["--update", "/version"]);
});

test("omits passphrase arguments when no passphrase file exists", async () => {
  const input = setup({ passphrase: "" });
  await signRpmRepositoryArtifacts(input);
  expect(input.executeInteractive.mock.calls[0][1][1]).not.toContain("--passphrase-file");
  expect(input.executeInteractive.mock.calls[3][1]).not.toContain("--passphrase-file");
});

test("rejects missing SELinux packages and invalid RPM signatures", async () => {
  await expect(
    signRpmRepositoryArtifacts(setup({ list: jest.fn(async () => ["glusterfs.rpm"]) })),
  ).rejects.toThrow("missing installable glusterfs-selinux RPM");
  await expect(
    signRpmRepositoryArtifacts(
      setup({ execute: jest.fn(async () => ({ stdout: "Signature: NOT OK", stderr: "" })) }),
    ),
  ).rejects.toThrow("RPM signature missing or invalid: glusterfs.rpm");
});
