import { expect, jest, test } from "@jest/globals";
import resolveRunBaseImages from "../../../src/conductor/resolve-run/base-images.mjs";

const setup = (overrides = {}) => ({
  env: (_name, fallback) => fallback,
  log: jest.fn(),
  defaultBaseImages: { debian: "debian:stable" },
  assertFloatingBaseImageReferences: jest.fn(),
  checkDockerHubPreflight: jest.fn(async () => ({ checked: false })),
  resolveBaseImageDigests: jest.fn(async () => ({ debian: "sha256:debian" })),
  run: jest.fn(),
  retryUpstream: jest.fn(),
  dockerAuthFile: "/auth",
  isDockerHubReference: jest.fn(() => true),
  ...overrides,
});

test("validates base references, checks quotas, and resolves image digests", async () => {
  const input = setup({
    checkDockerHubPreflight: async () => ({ checked: true, remaining: 3, limit: 5 }),
  });
  await expect(resolveRunBaseImages(input)).resolves.toEqual({
    baseImages: { debian: "debian:stable" },
    baseImageDigests: { debian: "sha256:debian" },
  });
  expect(input.assertFloatingBaseImageReferences).toHaveBeenCalledWith(input.defaultBaseImages);
  expect(input.log).toHaveBeenCalledWith("Docker Hub quota", "3/5 remaining");
  expect(input.resolveBaseImageDigests).toHaveBeenCalledWith(input.defaultBaseImages, {
    run: input.run,
    retryUpstream: input.retryUpstream,
    dockerAuthFile: "/auth",
    isDockerHubReference: input.isDockerHubReference,
  });
});

test("uses configured base images", async () => {
  const input = setup({
    env: () => '{"debian":"mirror:stable"}',
    resolveBaseImageDigests: async () => ({ debian: "sha256:mirror" }),
  });
  await expect(resolveRunBaseImages(input)).resolves.toMatchObject({
    baseImages: { debian: "mirror:stable" },
    baseImageDigests: { debian: "sha256:mirror" },
  });
});
