import { expect, jest, test } from "@jest/globals";
import resolveAptSigningKey from "../../../src/sign/apt/repository-config.mjs";

test("prefers the APT signing key", () => {
  const readEnv = jest.fn(
    (name) => ({ APT_SIGNING_KEY: "apt-key", RPM_SIGNING_KEY: "rpm-key" })[name],
  );
  expect(resolveAptSigningKey(readEnv)).toBe("apt-key");
});

test("uses the RPM signing key when the APT key is absent", () => {
  const readEnv = jest.fn(
    (name, fallback = "") => ({ RPM_SIGNING_KEY: "rpm-key" })[name] || fallback,
  );
  expect(resolveAptSigningKey(readEnv)).toBe("rpm-key");
});

test("requires a signing key", () => {
  expect(() => resolveAptSigningKey(() => "")).toThrow(
    "APT_SIGNING_KEY or RPM_SIGNING_KEY is required",
  );
});
