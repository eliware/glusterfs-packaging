import { expect, jest, test } from "@jest/globals";
import signRelease from "../../../src/make/apt/sign-release.mjs";

test("dispatches APT release signing with the repository settings", async () => {
  const execute = jest.fn(async () => {});
  const readEnv = jest.fn(
    (name, fallback = "") =>
      ({ APT_SIGNING_KEY: "apt-key", APT_SIGNING_PASSPHRASE_FILE: "/secret/passphrase" })[name] ??
      fallback,
  );
  const environment = { KEEP: "value" };
  await signRelease({
    releaseFile: "/repo/dists/stable/Release",
    suite: "stable",
    repository: "/repo",
    readEnv,
    execute,
    environment,
  });
  expect(execute).toHaveBeenCalledWith(
    "gpg",
    expect.arrayContaining(["--passphrase-file", "/secret/passphrase"]),
    expect.objectContaining({ env: environment }),
  );
});
