import { expect, jest, test } from "@jest/globals";
import signReleaseManifest from "../../../src/write/release-manifest/sign.mjs";

test("requires a signing key unless unsigned output is allowed", async () => {
  const input = {
    readEnv: (_key, fallback) => fallback,
    warn: jest.fn(),
    executeInteractive: jest.fn(),
  };
  await expect(signReleaseManifest(input)).rejects.toThrow("set RELEASE_MANIFEST_SIGNING_KEY");
  await expect(
    signReleaseManifest({
      ...input,
      readEnv: (key, fallback) => (key === "RELEASE_MANIFEST_ALLOW_UNSIGNED" ? "1" : fallback),
    }),
  ).resolves.toBeUndefined();
  expect(input.warn).toHaveBeenCalled();
});

test("signs with the release key", async () => {
  const executeInteractive = jest.fn();
  await expect(
    signReleaseManifest({
      manifestFile: "/manifest",
      environment: {},
      executeInteractive,
      readEnv: (key, fallback) => (key === "RELEASE_MANIFEST_SIGNING_KEY" ? "key" : fallback),
    }),
  ).resolves.toBe(true);
  expect(executeInteractive).toHaveBeenCalledWith(
    "gpg",
    expect.arrayContaining(["key", "/manifest.asc", "/manifest"]),
    { env: {} },
  );
});
