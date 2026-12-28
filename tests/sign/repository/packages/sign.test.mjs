import { expect, jest, test } from "@jest/globals";
import signRpmPackages from "../../../../src/sign/repository/packages/sign.mjs";

test.each(["/secret/passphrase", ""])(
  "signs package RPMs with passphrase %s",
  async (passphrase) => {
    const executeInteractive = jest.fn(async () => {});
    await signRpmPackages({
      rpmFiles: ["glusterfs.rpm"],
      versionDir: "/version",
      key: "release-key",
      passphrase,
      signingEnv: { KEEP: "value" },
      executeInteractive,
    });
    expect(executeInteractive).toHaveBeenCalledWith(
      "rpmsign",
      expect.arrayContaining(["--addsign", "--key-id", "release-key", "/version/glusterfs.rpm"]),
      expect.objectContaining({ env: { KEEP: "value" } }),
    );
  },
);
