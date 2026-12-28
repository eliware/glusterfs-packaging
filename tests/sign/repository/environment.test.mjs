import { expect, test } from "@jest/globals";
import createRepositorySigningEnvironment from "../../../src/sign/repository/environment.mjs";

test("resolves signing settings and removes the terminal environment value", () => {
  const result = createRepositorySigningEnvironment({
    readEnv: (name) =>
      ({ RPM_SIGNING_KEY: "release-key", RPM_SIGNING_PASSPHRASE_FILE: "/key/pass" })[name],
    environment: { GPG_TTY: "/dev/pts/1", PATH: "/bin" },
  });
  expect(result).toEqual({
    key: "release-key",
    passphrase: "/key/pass",
    signingEnv: { PATH: "/bin" },
  });
});

test("requires a signing key", () => {
  expect(() => createRepositorySigningEnvironment({ readEnv: () => "", environment: {} })).toThrow(
    "set RPM_SIGNING_KEY",
  );
});
