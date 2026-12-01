import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import signRpmRepositoryMetadata from "../../../src/sign/repository/metadata.mjs";

test.each(["/secret/passphrase", ""])("updates and signs RPM metadata", async (passphrase) => {
  const executeInteractive = jest.fn();
  await signRpmRepositoryMetadata({
    versionDir: "/version",
    key: "release-key",
    passphrase,
    signingEnv: { KEEP: "value" },
    executeInteractive,
  });
  expect(executeInteractive.mock.calls[0]).toEqual(["createrepo_c", ["--update", "/version"]]);
  expect(executeInteractive.mock.calls[1][0]).toBe("gpg");
  expect(executeInteractive.mock.calls[1][1]).toContain(
    path.join("/version", "repodata/repomd.xml"),
  );
  expect(executeInteractive.mock.calls[1][1].includes("--passphrase-file")).toBe(
    Boolean(passphrase),
  );
});
