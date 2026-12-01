import { expect, jest, test } from "@jest/globals";
import aptSigningConfig from "../../../src/sign/apt/signing-config.mjs";

const reader = (values) => jest.fn((name, fallback = "") => values[name] ?? fallback);

test("returns no signing configuration when no key exists", () => {
  expect(aptSigningConfig({ readEnv: reader({}), environment: {} })).toBeNull();
});

test("selects APT key and passphrase ahead of RPM fallbacks", () => {
  const config = aptSigningConfig({
    readEnv: reader({
      APT_SIGNING_KEY: "apt-key",
      RPM_SIGNING_KEY: "rpm-key",
      APT_SIGNING_PASSPHRASE_FILE: "/apt/pass",
      RPM_SIGNING_PASSPHRASE_FILE: "/rpm/pass",
    }),
    environment: { GPG_TTY: "terminal", KEEP: "value" },
  });
  expect(config).toEqual({
    key: "apt-key",
    extra: ["--no-tty", "--pinentry-mode", "loopback", "--passphrase-file", "/apt/pass"],
    environment: { KEEP: "value" },
  });
});

test("selects RPM fallback values and omits passphrase arguments", () => {
  const config = aptSigningConfig({
    readEnv: reader({ RPM_SIGNING_KEY: "rpm-key" }),
    environment: { KEEP: "value" },
  });
  expect(config.key).toBe("rpm-key");
  expect(config.extra).toEqual(["--no-tty", "--pinentry-mode", "loopback"]);
  expect(config.environment).toEqual({ KEEP: "value" });
});

test("uses the process environment when no signing environment is supplied", () => {
  const expected = { ...process.env };
  delete expected.GPG_TTY;
  expect(aptSigningConfig({ readEnv: reader({ APT_SIGNING_KEY: "apt-key" }) }).environment).toEqual(
    expected,
  );
});
