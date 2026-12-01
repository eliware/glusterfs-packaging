import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import writeAndSignRpmChecksums from "../../../src/sign/repository/checksums.mjs";

test.each(["/secret/passphrase", ""])(
  "writes and signs sorted RPM checksums",
  async (passphrase) => {
    const list = jest.fn(async () => ["z.rpm", "a.rpm", "readme"]);
    const execute = jest.fn(async () => ({ stdout: "checksums\n" }));
    const executeInteractive = jest.fn();
    const write = jest.fn();
    await writeAndSignRpmChecksums({
      versionDir: "/version",
      key: "release-key",
      passphrase,
      signingEnv: {},
      list,
      execute,
      executeInteractive,
      write,
    });
    expect(execute).toHaveBeenCalledWith("sha256sum", ["--", "a.rpm", "z.rpm"], {
      cwd: "/version",
      capture: true,
    });
    expect(write).toHaveBeenCalledWith(path.join("/version", "SHA256SUMS"), "checksums\n");
    expect(executeInteractive).toHaveBeenCalledWith(
      "gpg",
      expect.arrayContaining([path.join("/version", "SHA256SUMS")]),
      { env: {} },
    );
    expect(executeInteractive.mock.calls[0][1].includes("--passphrase-file")).toBe(
      Boolean(passphrase),
    );
  },
);
