import { test, expect, jest } from "@jest/globals";
import {
  assertFloatingBaseImageReferences,
  DEFAULT_BASE_IMAGES,
  resolveBaseImageDigests,
} from "../src/base-image-inputs.mjs";

const digest = `sha256:${"a".repeat(64)}`;

test("defines moving base image references", () => {
  expect(DEFAULT_BASE_IMAGES.centos).toBe("quay.io/centos/centos:stream10");
  expect(Object.keys(DEFAULT_BASE_IMAGES)).toHaveLength(6);
});

test("rejects invalid or digest-pinned base images", () => {
  expect(() => assertFloatingBaseImageReferences(null)).toThrow();
  expect(() => assertFloatingBaseImageReferences([])).toThrow();
  expect(() => assertFloatingBaseImageReferences({ centos: "" })).toThrow();
  expect(() => assertFloatingBaseImageReferences({ centos: "image@sha256:digest" })).toThrow();
});

test("resolves a moving image reference through Skopeo", async () => {
  const run = jest.fn().mockResolvedValue({ stdout: `${digest}\n` });
  const retryUpstream = async (label, operation) => operation();
  const result = await resolveBaseImageDigests(
    { centos: "quay.io/centos/centos:stream10" },
    {
      run,
      retryUpstream,
      dockerAuthFile: () => "/home/runner/.docker/config.json",
      isDockerHubReference: () => false,
    },
  );
  expect(result).toEqual({ centos: digest });
  expect(run).toHaveBeenCalledWith(
    "skopeo",
    ["inspect", "--format", "{{.Digest}}", "docker://quay.io/centos/centos:stream10"],
    { capture: true, timeout: 30000 },
  );
});

test("uses Docker manifest inspection when Skopeo cannot resolve a digest", async () => {
  const run = jest
    .fn()
    .mockRejectedValueOnce(new Error("Skopeo unavailable"))
    .mockResolvedValueOnce({ stdout: JSON.stringify({ digest }) });
  const retryUpstream = async (label, operation) => operation();
  const result = await resolveBaseImageDigests(
    { ubuntu: "ubuntu:24.04" },
    {
      run,
      retryUpstream,
      dockerAuthFile: () => "/home/runner/.docker/config.json",
      isDockerHubReference: () => true,
    },
  );
  expect(result).toEqual({ ubuntu: digest });
  expect(run.mock.calls[0][1]).toContain("--authfile");
  expect(run.mock.calls[1][0]).toBe("docker");
});
