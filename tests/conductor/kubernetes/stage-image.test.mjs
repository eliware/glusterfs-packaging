import { expect, jest, test } from "@jest/globals";
import stage from "../../../src/conductor/kubernetes/stage-image.mjs";

const repository = "ghcr.io/eliware/glusterfs-staging";
const input = {
  image: "local-image:tag",
  requestId: "12345",
  environment: {
    CONDUCTOR_SMOKE_REGISTRY_REPOSITORY: repository,
    CONDUCTOR_GHCR_AUTH_FILE: "/secrets/containers-auth.json",
    GHCR_TOKEN_FILE: "/secrets/github-token",
  },
  expectedLabels: { "org.eliware.gluster.source-commit": "abc" },
};
const verifyPrivatePackage = jest.fn(async () => true);
const configOutput = JSON.stringify({
  os: "linux",
  architecture: "amd64",
  config: { Labels: input.expectedLabels },
});

test("resolves the package target by digest", async () => {
  const pinned = "ghcr.io/eliware/glusterfs-el10-package-builder@sha256:" + "a".repeat(64);
  const environment = {
    CONDUCTOR_SMOKE_DISTRIBUTION: "centos-stream-10",
    RPM_BUILDER_IMAGE: pinned,
  };
  await expect(stage({ ...input, repoDir: "/repo", environment })).resolves.toBe(pinned);
  environment.CONDUCTOR_SMOKE_DISTRIBUTION = "rocky-10";
  await expect(stage({ ...input, repoDir: "/repo", environment })).rejects.toThrow("pinned");
  environment.SMOKE_IMAGE_ROCKY_10 = pinned;
  await expect(stage({ ...input, repoDir: "/repo", environment })).resolves.toBe(pinned);
});

test.each(["", "registry.example/repo", "ghcr.io/other/repo", "invalid"])(
  "rejects an invalid staging location %s",
  async (value) => {
    await expect(
      stage(
        {
          ...input,
          environment: { ...input.environment, CONDUCTOR_SMOKE_REGISTRY_REPOSITORY: value },
        },
        jest.fn(),
        verifyPrivatePackage,
      ),
    ).rejects.toThrow("private GHCR");
  },
);

test("copies and inspects a private GHCR image with Skopeo", async () => {
  const digest = `${repository}@sha256:${"b".repeat(64)}`;
  const digestValue = `sha256:${"b".repeat(64)}`;
  const execute = jest
    .fn()
    .mockResolvedValueOnce({ stdout: `${digestValue} linux/amd64\n` })
    .mockResolvedValueOnce({ stdout: configOutput })
    .mockResolvedValueOnce({ stdout: "" })
    .mockResolvedValueOnce({ stdout: `${digestValue} linux/amd64\n` })
    .mockResolvedValueOnce({ stdout: configOutput });
  await expect(stage(input, execute, verifyPrivatePackage)).resolves.toEqual({
    reference: digest,
    labels: input.expectedLabels,
  });
  expect(verifyPrivatePackage).toHaveBeenCalledWith(
    expect.objectContaining({ repository, tokenFile: "/secrets/github-token" }),
  );
  expect(execute).toHaveBeenNthCalledWith(
    3,
    "skopeo",
    [
      "copy",
      "--all",
      "--dest-authfile",
      "/secrets/containers-auth.json",
      "docker-daemon:local-image:tag",
      `docker://${repository}:12345`,
    ],
    { capture: true },
  );
  expect(execute).toHaveBeenNthCalledWith(
    4,
    "skopeo",
    [
      "inspect",
      "--authfile",
      "/secrets/containers-auth.json",
      "--format",
      "{{.Digest}} {{.Os}}/{{.Architecture}}",
      `docker://${repository}:12345`,
    ],
    { capture: true },
  );
  expect(execute).toHaveBeenNthCalledWith(
    5,
    "skopeo",
    [
      "inspect",
      "--authfile",
      "/secrets/containers-auth.json",
      "--config",
      `docker://${repository}:12345`,
    ],
    { capture: true },
  );
});

test("rejects missing auth and malformed request identity before writing", async () => {
  const execute = jest.fn();
  await expect(
    stage({ ...input, requestId: "uuid" }, execute, verifyPrivatePackage),
  ).rejects.toThrow("request ID must be decimal");
  await expect(
    stage({ ...input, requestId: undefined }, execute, verifyPrivatePackage),
  ).rejects.toThrow("request ID must be decimal");
  await expect(
    stage(
      { ...input, environment: { ...input.environment, CONDUCTOR_GHCR_AUTH_FILE: "" } },
      execute,
      verifyPrivatePackage,
    ),
  ).rejects.toThrow("CONDUCTOR_GHCR_AUTH_FILE is required");
  expect(execute).not.toHaveBeenCalled();
});

test("uses default command and visibility services without making a request on invalid input", async () => {
  await expect(
    stage({ ...input, environment: { CONDUCTOR_SMOKE_REGISTRY_REPOSITORY: "bad" } }),
  ).rejects.toThrow("private GHCR");
});

test("rejects a missing digest and an absent staging repository", async () => {
  await expect(stage(input, async () => ({ stdout: "[]" }), verifyPrivatePackage)).rejects.toThrow(
    "invalid SHA256 digest",
  );
  await expect(
    stage(input, async () => ({ stdout: `${repository}@sha256:wrong` }), verifyPrivatePackage),
  ).rejects.toThrow("invalid SHA256 digest");
  await expect(stage(input, async () => ({ stdout: " " }), verifyPrivatePackage)).rejects.toThrow(
    "invalid SHA256 digest",
  );
  await expect(stage({ ...input, environment: {} }, jest.fn())).rejects.toThrow("private GHCR");
});

test("passes BuildKit OCI exports to Skopeo without a container daemon", async () => {
  const execute = jest
    .fn()
    .mockResolvedValueOnce({ stdout: `sha256:${"c".repeat(64)} linux/amd64` })
    .mockResolvedValueOnce({ stdout: configOutput })
    .mockResolvedValueOnce({ stdout: "" })
    .mockResolvedValueOnce({ stdout: `sha256:${"c".repeat(64)} linux/amd64` })
    .mockResolvedValueOnce({ stdout: configOutput });
  await stage({ ...input, image: "oci:/tmp/image-layout:latest" }, execute, verifyPrivatePackage);
  expect(execute.mock.calls[0][1]).toContain("oci:/tmp/image-layout:latest");
});

test("rejects staging digest mismatches and unsupported platforms", async () => {
  const digest = `sha256:${"a".repeat(64)} linux/amd64`;
  const mismatch = jest
    .fn()
    .mockResolvedValueOnce({ stdout: digest })
    .mockResolvedValueOnce({ stdout: configOutput })
    .mockResolvedValueOnce({ stdout: "" })
    .mockResolvedValueOnce({ stdout: `sha256:${"b".repeat(64)} linux/amd64` })
    .mockResolvedValueOnce({ stdout: configOutput });
  await expect(stage(input, mismatch, verifyPrivatePackage)).rejects.toThrow("does not match");
  const wrongPlatform = jest.fn(async () => ({ stdout: `${digest.split(" ")[0]} linux/arm64` }));
  await expect(stage(input, wrongPlatform, verifyPrivatePackage)).rejects.toThrow("linux/amd64");
  const malformed = jest.fn(async () => ({ stdout: `${digest} unexpected` }));
  await expect(stage(input, malformed, verifyPrivatePackage)).rejects.toThrow(
    "invalid SHA256 digest",
  );
});
