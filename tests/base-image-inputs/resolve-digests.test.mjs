import { expect, jest, test } from "@jest/globals";
import resolveDigests from "../../src/base-image-inputs/resolve-digests.mjs";

const digest = `sha256:${"a".repeat(64)}`;
const dependencies = (overrides = {}) => ({
  run: jest.fn(async () => ({ stdout: `${digest}\n` })),
  retryUpstream: async (_label, operation) => operation(),
  dockerAuthFile: jest.fn(() => "auth.json"),
  isDockerHubReference: (reference) => reference.startsWith("docker.io/"),
  ...overrides,
});

test("resolves Docker Hub tags through skopeo with configured credentials", async () => {
  const services = dependencies();
  await expect(
    resolveDigests({ gluster: "docker.io/library/debian:12" }, services),
  ).resolves.toEqual({
    gluster: digest,
  });
  expect(services.run).toHaveBeenCalledWith(
    "skopeo",
    [
      "inspect",
      "--authfile",
      "auth.json",
      "--format",
      "{{.Digest}}",
      "docker://docker.io/library/debian:12",
    ],
    { capture: true, timeout: 30000 },
  );
});

test("resolves non-Docker Hub tags without an auth file", async () => {
  const services = dependencies({ isDockerHubReference: () => false });
  await resolveDigests({ centos: "quay.io/centos/centos:stream10" }, services);
  expect(services.run).toHaveBeenCalledWith(
    "skopeo",
    ["inspect", "--format", "{{.Digest}}", "docker://quay.io/centos/centos:stream10"],
    { capture: true, timeout: 30000 },
  );
});

test("falls back to Docker manifest inspection when skopeo has no digest", async () => {
  const run = jest
    .fn()
    .mockResolvedValueOnce({ stdout: "not available" })
    .mockResolvedValueOnce({ stdout: JSON.stringify({ digest }) });
  await expect(
    resolveDigests(
      { gluster: "quay.io/example/base:latest" },
      dependencies({ run, dockerAuthFile: () => "", isDockerHubReference: () => false }),
    ),
  ).resolves.toEqual({ gluster: digest });
  expect(run.mock.calls[0][1]).not.toContain("--authfile");
  expect(run.mock.calls[1][0]).toBe("docker");
});

test("falls back to Docker inspection for Docker Hub when skopeo fails", async () => {
  const run = jest
    .fn()
    .mockRejectedValueOnce(new Error("Skopeo unavailable"))
    .mockResolvedValueOnce({ stdout: JSON.stringify({ digest }) });
  await expect(
    resolveDigests(
      { ubuntu: "ubuntu:24.04" },
      dependencies({ run, dockerAuthFile: () => "auth.json", isDockerHubReference: () => true }),
    ),
  ).resolves.toEqual({ ubuntu: digest });
  expect(run.mock.calls[0][1]).toContain("--authfile");
  expect(run.mock.calls[1][0]).toBe("docker");
});

test("falls back after skopeo failure and rejects unresolved tags", async () => {
  const run = jest
    .fn()
    .mockRejectedValueOnce(new Error("skopeo failed"))
    .mockResolvedValueOnce({ stdout: JSON.stringify({ digest: "missing" }) });
  await expect(
    resolveDigests({ gluster: "quay.io/example/base:latest" }, dependencies({ run })),
  ).rejects.toMatchObject({
    message: "could not resolve current base-image tag: quay.io/example/base:latest",
    cause: expect.objectContaining({
      message: "registry returned no image digest for quay.io/example/base:latest",
    }),
  });
});

test("does not resolve pinned references", async () => {
  const services = dependencies();
  await expect(resolveDigests({ gluster: "debian@sha256:abc" }, services)).rejects.toThrow(
    "must use a moving tag without a digest pin",
  );
  expect(services.run).not.toHaveBeenCalled();
});

test("returns no digests when the public resolver receives no images", async () => {
  const run = jest.fn();
  await expect(
    resolveDigests(
      {},
      {
        run,
        retryUpstream: async (_label, operation) => operation(),
        dockerAuthFile: () => "auth.json",
        isDockerHubReference: () => false,
      },
    ),
  ).resolves.toEqual({});
  expect(run).not.toHaveBeenCalled();
});
