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

test("rejects a Skopeo response without a digest", async () => {
  const run = jest.fn().mockResolvedValueOnce({ stdout: "not available" });
  await expect(
    resolveDigests(
      { gluster: "quay.io/example/base:latest" },
      dependencies({ run, dockerAuthFile: () => "", isDockerHubReference: () => false }),
    ),
  ).rejects.toMatchObject({
    message: "could not resolve current base-image tag: quay.io/example/base:latest",
    cause: expect.objectContaining({
      message: "registry returned no image digest for quay.io/example/base:latest",
    }),
  });
  expect(run).toHaveBeenCalledTimes(1);
});

test("rejects Skopeo failures without requiring Docker", async () => {
  const run = jest.fn().mockRejectedValueOnce(new Error("Skopeo unavailable"));
  await expect(
    resolveDigests(
      { ubuntu: "ubuntu:24.04" },
      dependencies({ run, dockerAuthFile: () => "auth.json", isDockerHubReference: () => true }),
    ),
  ).rejects.toMatchObject({
    message: "could not resolve current base-image tag: ubuntu:24.04",
    cause: expect.objectContaining({ message: "Skopeo could not inspect ubuntu:24.04" }),
  });
  expect(run.mock.calls[0][1]).toContain("--authfile");
  expect(run).toHaveBeenCalledTimes(1);
});

test("reports unresolved Skopeo digests", async () => {
  const run = jest.fn().mockResolvedValueOnce({ stdout: "missing" });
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
