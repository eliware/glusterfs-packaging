import { expect, jest, test } from "@jest/globals";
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

test("runs package signing, repository metadata, and checksum stages in order", async () => {
  const input = setup();
  await signRpmRepositoryArtifacts(input);
  expect(input.executeInteractive.mock.calls.map(([command]) => command)).toEqual([
    "rpmsign",
    "rpmsign",
    "createrepo_c",
    "gpg",
    "gpg",
  ]);
  expect(input.execute.mock.calls.map(([command]) => command)).toEqual(["rpm", "rpm", "sha256sum"]);
  expect(input.write).toHaveBeenCalledTimes(1);
});
