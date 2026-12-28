import { expect, test } from "@jest/globals";
import resolveAptSigningKey from "../../../src/sign/apt/repository-config.mjs";

test("uses the APT key or falls back to the RPM signing key", () => {
  expect(
    resolveAptSigningKey((name, fallback) => ({ APT_SIGNING_KEY: "apt-key" })[name] ?? fallback),
  ).toBe("apt-key");
  expect(
    resolveAptSigningKey((name, fallback) => ({ RPM_SIGNING_KEY: "rpm-key" })[name] ?? fallback),
  ).toBe("rpm-key");
});

test("requires a configured signing key", () => {
  expect(() => resolveAptSigningKey((_name, fallback) => fallback)).toThrow(
    "APT_SIGNING_KEY or RPM_SIGNING_KEY is required",
  );
});
