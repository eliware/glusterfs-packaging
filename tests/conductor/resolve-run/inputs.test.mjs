import { test, expect, jest } from "@jest/globals";
import resolveConductorRunInputs from "../../../src/conductor/resolve-run/inputs.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
const releases = [
  { tag_name: "v11.1", draft: false, prerelease: false, published_at: "2025-12-01" },
  { tag_name: "v11.2", draft: false, prerelease: false, published_at: "2026-01-01" },
];
const commit = "a".repeat(40);
const setup = (overrides = {}) => ({
  env: (name, fallback) => (name === "CONDUCTOR_LANES" ? "debian-stable" : fallback),
  log: jest.fn(),
  retryUpstream: async (_label, operation) => operation(),
  run: async (_command, args) =>
    args[0] === "--fail" ? { stdout: JSON.stringify(releases) } : { stdout: `${commit}\n` },
  checkGitHubRateLimit: async () => ({ checked: false }),
  checkDockerHubPreflight: async () => ({ checked: false }),
  resolveBaseImageDigests: async () => ({ base: "sha256:base" }),
  dockerAuthFile: "/auth",
  isDockerHubReference: () => true,
  defaultBaseImages: { base: "repo:tag" },
  assertFloatingBaseImageReferences: jest.fn(),
  dateStamp: () => "20260101",
  buildLanes: () => [{ id: "debian-stable", baseKey: "base", version: "11.2" }],
  force: false,
  packageCheckpointInputsMatch: () => true,
  isImageCheckpointValid: jest.fn(() => true),
  ...overrides,
});

test("resolves upstream inputs and selected lanes", async () => {
  const output = await resolveConductorRunInputs(setup());
  expect(output).toMatchObject({
    inputs: { stableTag: "v11.2", sourceCommit: commit, rollingCommit: commit },
    lanes: [{ id: "debian-stable" }],
  });
  expect(output.baseImageReference(output.lanes[0])).toBe("repo:tag");
  expect(output.baseDigest(output.lanes[0])).toBe("sha256:base");
  expect(output.packageInputsMatch({}, output.lanes[0])).toBe(true);
});

test("uses non-peeled tags and quota details", async () => {
  const run = async (_command, args) => {
    if (args[0] === "--fail") return { stdout: JSON.stringify(releases) };
    if (args.some((value) => String(value).includes("^{}"))) return { stdout: "\n" };
    return { stdout: `${commit}\n` };
  };
  const input = setup({
    run,
    checkGitHubRateLimit: async () => ({
      checked: true,
      remaining: 2,
      limit: 5,
      reset: 1767225600,
    }),
    checkDockerHubPreflight: async () => ({ checked: true, remaining: 3, limit: 10 }),
  });
  const output = await resolveConductorRunInputs(input);
  expect(output.inputs.sourceCommit).toBe(commit);
  expect(input.log).toHaveBeenCalledTimes(4);
});

test("rejects missing releases and empty lane selections", async () => {
  await expect(
    resolveConductorRunInputs(setup({ run: async () => ({ stdout: "[]" }) })),
  ).rejects.toThrow("no stable GlusterFS release");
  await expect(
    resolveConductorRunInputs(
      setup({ env: (name, fallback) => (name === "CONDUCTOR_LANES" ? "missing" : fallback) }),
    ),
  ).rejects.toThrow("no conductor lanes selected");
});

test("applies forced checkpoint validation inputs", async () => {
  const validate = jest.fn(() => true);
  const output = await resolveConductorRunInputs(
    setup({
      force: true,
      isImageCheckpointValid: validate,
      packageCheckpointInputsMatch: () => true,
    }),
  );
  expect(output.packageInputsMatch({}, output.lanes[0])).toBe(false);
  expect(
    output.imageInputsMatch({
      checkpoint: {},
      lane: output.lanes[0],
      distribution: "debian",
      baseKey: "base",
    }),
  ).toBe(true);
  expect(validate).toHaveBeenCalledWith(
    expect.objectContaining({ force: true, baseImage: "repo:tag" }),
  );
});

test("binds each lane to its configured builder image", async () => {
  const builders = {
    RPM_BUILDER_IMAGE: "rpm@sha256:rpm",
    DEBIAN_BUILDER_IMAGE: "debian@sha256:debian",
    UBUNTU_BUILDER_IMAGE: "ubuntu@sha256:ubuntu",
  };
  const lanes = [
    { id: "epel10-stable", format: "rpm", baseKey: "base", version: "11.2" },
    {
      id: "debian-stable",
      format: "deb",
      distribution: "debian",
      baseKey: "base",
      version: "11.2",
    },
    {
      id: "ubuntu-stable",
      format: "deb",
      distribution: "ubuntu",
      baseKey: "base",
      version: "11.2",
    },
  ];
  const output = await resolveConductorRunInputs(
    setup({
      env: (name, fallback) =>
        name === "CONDUCTOR_LANES"
          ? lanes.map(({ id }) => id).join(",")
          : builders[name] || fallback,
      buildLanes: () => lanes,
    }),
  );
  expect(output.lanes.map(({ builderImage }) => builderImage)).toEqual([
    builders.RPM_BUILDER_IMAGE,
    builders.DEBIAN_BUILDER_IMAGE,
    builders.UBUNTU_BUILDER_IMAGE,
  ]);
});
