import { test, expect, jest } from "@jest/globals";
import runLocalImageBuild from "../../../src/conductor/run/local-image-build.mjs";

const setup = (overrides = {}) => {
  const updates = [];
  const command = jest.fn(async () => ({}));
  return {
    lane: {
      id: "lane1",
      channel: "stable",
      format: "rpm",
      version: "11.2",
      sourceRef: "main",
      sourceCommit: "abc",
    },
    distribution: "centos",
    image: "repo:tag",
    baseKey: "base",
    fields: { packaging_commit: "commit", package_candidate: "p1", package_provenance: "prov" },
    workspaceRoot: "/work",
    runId: "run1",
    smokeIdentity: { requestId: "1234567890124", attempt: 2 },
    repoRoot: "/repo",
    baseImages: { base: "base:tag" },
    baseImageDigests: { base: "sha256:base" },
    skipPublication: false,
    env: (_key, fallback) => fallback,
    localStatus: () => ({ update: async (item) => updates.push(item) }),
    mkdir: async () => {},
    log: jest.fn(),
    withLocalStageLock: async (_name, task) => task(),
    run: command,
    updates,
    command,
    ...overrides,
  };
};

test("runs a local image build and reports success", async () => {
  const input = setup();
  const output = await runLocalImageBuild(input);
  expect(output.imageResultFile).toContain("image-centos.json");
  expect(input.updates.map((item) => item.state)).toEqual(["queued", "in_progress", "success"]);
  expect(input.log).toHaveBeenCalledWith("lane1: image build starting", "centos repo:tag");
  expect(input.command.mock.calls[0][2].env).toMatchObject({
    IMAGE: "repo:tag",
    CONTAINER_RUNTIME: "docker",
  });
});

test("selects the DEB and Oracle Dockerfiles", async () => {
  const deb = setup({
    lane: {
      id: "lane1",
      channel: "preview",
      format: "deb",
      version: "1",
      sourceRef: "main",
      sourceCommit: "abc",
    },
    distribution: "debian",
  });
  await runLocalImageBuild(deb);
  expect(deb.command.mock.calls[0][2].env.DOCKERFILE).toContain("debian12");
  const oracle = setup({ distribution: "oracle" });
  await runLocalImageBuild(oracle);
  expect(oracle.command.mock.calls[0][2].env.DOCKERFILE).toContain("oracle10");
});

test("marks failed builds and attaches build context to the error", async () => {
  const error = new Error("docker failed");
  const input = setup({
    run: async () => {
      throw error;
    },
  });
  await expect(runLocalImageBuild(input)).rejects.toBe(error);
  expect(error).toMatchObject({ distribution: "centos", base_key: "base" });
  expect(input.updates.at(-1)).toMatchObject({ state: "failure", error: "docker failed" });
});

test("uses the publish flag and supplied runtime", async () => {
  const input = setup({
    skipPublication: true,
    env: (_key, fallback) => (fallback === "docker" ? "podman" : fallback),
  });
  await runLocalImageBuild(input);
  expect(input.command.mock.calls[0][2].env).toMatchObject({
    PUBLISH_IMAGE: "0",
    CONTAINER_RUNTIME: "podman",
  });
});

test("uses remote BuildKit for scheduled Kubernetes image builds", async () => {
  const buildRemoteImage = jest.fn(async () => {});
  const input = setup({
    env: (key, fallback) =>
      key === "KUBERNETES_SERVICE_HOST" ? "kubernetes.default.svc" : fallback,
    buildRemoteImage,
    createRequestId: jest.fn(() => "1234567890124"),
    reserveBuildWorker: jest.fn(),
    createImageBuildContext: jest.fn(),
    runBuildctl: jest.fn(),
    exists: jest.fn(),
    rm: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn(),
    signal: new AbortController().signal,
  });
  await runLocalImageBuild(input);
  expect(buildRemoteImage).toHaveBeenCalledWith(
    expect.objectContaining({
      lane: input.lane,
      distribution: input.distribution,
      fields: input.fields,
      createRequestId: input.createRequestId,
      runBuildctl: input.runBuildctl,
      signal: input.signal,
    }),
  );
  expect(input.command).not.toHaveBeenCalled();
});
