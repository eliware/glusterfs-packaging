import { expect, jest, test } from "@jest/globals";
import verifyBaseImage from "../../../src/local-image/build-stages/base-image.mjs";

const setup = (overrides = {}) => ({
  baseImage: "debian:12",
  baseImageDigest: "sha256:base",
  runtime: "podman",
  log: jest.fn(),
  loggedRun: jest.fn(async () => {}),
  run: jest.fn(async () => ({ stdout: '["debian@sha256:base"]' })),
  ...overrides,
});

test("pulls and checks the base image digest", async () => {
  const config = setup();
  await verifyBaseImage(config);
  expect(config.loggedRun).toHaveBeenCalledWith("podman", ["pull", "debian:12"]);
  expect(config.run).toHaveBeenCalledWith("podman", expect.arrayContaining(["debian:12"]), {
    capture: true,
  });
});

test("rejects pinned references and changed digests", async () => {
  await expect(verifyBaseImage(setup({ baseImage: "debian:12@sha256:pinned" }))).rejects.toThrow(
    "moving tag",
  );
  await expect(verifyBaseImage(setup({ run: async () => ({ stdout: "[]" }) }))).rejects.toThrow(
    "digest changed",
  );
});
