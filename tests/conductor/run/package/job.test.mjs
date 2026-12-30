import { expect, jest, test } from "@jest/globals";
import runPackageJob from "../../../../src/conductor/run/package/job.mjs";
import {
  builderImage,
  createInput,
  entry,
  lane,
} from "../../../../test-fixtures/conductor/package-buildkit.mjs";

test("builds a direct package candidate with a complete Kubernetes proof", async () => {
  const input = createInput();
  const result = await runPackageJob(input);
  expect(input.createRequestId).toHaveBeenCalledTimes(1);
  expect(input.recordPendingBuild).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "123", attempt: 1, builderImage, fields: input.fields }),
  );
  expect(input.reserveBuildWorker).not.toHaveBeenCalled();
  expect(input.runBuildctl).not.toHaveBeenCalled();
  expect(input.dispatch).toHaveBeenCalledWith(
    expect.objectContaining({ output: "/tmp/candidate.build-123-1" }),
  );
  expect(input.rename).toHaveBeenCalledWith("/tmp/candidate.build-123-1", "/tmp/candidate");
  expect(input.runSmokePackage).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "123", attempt: 1, candidateDir: "/tmp/candidate" }),
  );
  expect(result.build).toMatchObject({
    provider: "kubernetes",
    request_id: "123",
    lane: lane.id,
    attempt: 1,
    source_commit: lane.sourceCommit,
    packaging_commit: "c".repeat(40),
    builder_digest: `sha256:${"b".repeat(64)}`,
    outputs: [
      expect.objectContaining({ path: "glusterfs-12.0-0.x86_64.rpm", size: 3 }),
      expect.objectContaining({ path: "repodata/repomd.xml", size: 8 }),
    ],
  });
  expect(result.validation).toEqual({ passed: true });
});

test("blocks retries of unresolved requests", async () => {
  const input = createInput({
    pendingBuild: { status: "package-build-pending", request_id: "999", attempt: 3 },
  });
  await expect(runPackageJob(input)).rejects.toThrow("requires recovery");
  expect(input.reserveBuildWorker).not.toHaveBeenCalled();
});

test("uses the image source root and no-op checkpoint callbacks by default", async () => {
  const input = createInput({
    sourceRoot: undefined,
    recordPendingBuild: undefined,
    recordSmokePassed: undefined,
  });
  await expect(runPackageJob(input)).resolves.toMatchObject({ request_id: "123" });
  expect(input.createBuildContext).toHaveBeenCalledWith(
    expect.objectContaining({ sourceRoot: "/app" }),
  );
});

test("rejects invalid source, request, output, and package metadata before promotion", async () => {
  await expect(runPackageJob(createInput({ env: () => "bad" }))).rejects.toThrow(
    "CONDUCTOR_SOURCE_REVISION must be a full commit SHA",
  );
  await expect(runPackageJob(createInput({ nodeRuntimeDigest: "latest" }))).rejects.toThrow(
    "Node runtime must resolve to a SHA256 digest",
  );
  await expect(runPackageJob(createInput({ nodeRuntimeDigest: undefined }))).rejects.toThrow(
    "Node runtime must resolve to a SHA256 digest",
  );
  await expect(
    runPackageJob(createInput({ nodeRuntimeImage: "docker.io/node:26" })),
  ).rejects.toThrow("approved GHCR image");
  await expect(runPackageJob(createInput({ nodeRuntimeImage: undefined }))).rejects.toThrow(
    "approved GHCR image",
  );
  await expect(runPackageJob(createInput({ createRequestId: () => "uuid" }))).rejects.toThrow(
    "request ID must be decimal",
  );
  await expect(runPackageJob(createInput({ createRequestId: () => undefined }))).rejects.toThrow(
    "request ID must be decimal",
  );
  await expect(
    runPackageJob(
      createInput({
        pendingBuild: { status: "package-build-pending", request_id: "123", attempt: -1 },
      }),
    ),
  ).rejects.toThrow("requires recovery");
  const existingOutput = createInput({
    exists: jest.fn(async (file) => file.endsWith("build-123-1")),
  });
  await expect(runPackageJob(existingOutput)).rejects.toThrow("build output already exists");
  expect(existingOutput.reserveBuildWorker).not.toHaveBeenCalled();

  const missingRpm = createInput({
    readdir: jest.fn(async (directory) =>
      directory.endsWith("repodata") ? [entry("repomd.xml")] : [entry("repodata")],
    ),
  });
  await expect(runPackageJob(missingRpm)).rejects.toThrow("has no .rpm package");
  expect(missingRpm.reserveBuildWorker).not.toHaveBeenCalled();
  expect(missingRpm.reservation.exclude).not.toHaveBeenCalled();
  expect(missingRpm.rm).toHaveBeenCalledWith("/tmp/candidate.build-123-1", {
    recursive: true,
    force: true,
  });

  const missingMetadata = createInput({
    readdir: jest.fn(async (directory) =>
      directory.endsWith("repodata") ? [] : [entry("glusterfs-12.0-0.x86_64.rpm")],
    ),
  });
  await expect(runPackageJob(missingMetadata)).rejects.toThrow("no RPM repository metadata");
});

test("requires DEB packages and repository indexes", async () => {
  const debLane = {
    ...lane,
    id: "debian-stable",
    format: "deb",
    distribution: "debian",
    suite: "bookworm",
    packageVersion: "12.0-1",
  };
  const debBuilder = `ghcr.io/eliware/glusterfs-debian-bookworm-package-builder@sha256:${"d".repeat(64)}`;
  const noDeb = createInput({
    lane: debLane,
    env: (name, fallback) =>
      name === "DEBIAN_BUILDER_IMAGE"
        ? debBuilder
        : name === "CONDUCTOR_SOURCE_REVISION"
          ? "c".repeat(40)
          : fallback,
  });
  await expect(runPackageJob(noDeb)).rejects.toThrow("has no .deb package");
  const debEntries = jest.fn(async (directory) =>
    directory.endsWith("binary-amd64")
      ? [entry("Packages.gz")]
      : directory.endsWith("main")
        ? [entry("binary-amd64")]
        : directory.endsWith("stable")
          ? [entry("main")]
          : directory.endsWith("dists")
            ? [entry("stable")]
            : [entry("glusterfs_12.0_amd64.deb"), entry("dists")],
  );
  const validDeb = createInput({
    lane: debLane,
    env: (name, fallback) =>
      name === "DEBIAN_BUILDER_IMAGE"
        ? debBuilder
        : name === "CONDUCTOR_SOURCE_REVISION"
          ? "c".repeat(40)
          : fallback,
    readdir: debEntries,
  });
  await expect(runPackageJob(validDeb)).resolves.toMatchObject({
    build: { provider: "kubernetes" },
  });
  const noIndex = createInput({
    lane: debLane,
    env: (name, fallback) =>
      name === "DEBIAN_BUILDER_IMAGE"
        ? debBuilder
        : name === "CONDUCTOR_SOURCE_REVISION"
          ? "c".repeat(40)
          : fallback,
    readdir: jest.fn(async (directory) =>
      directory.endsWith("binary-amd64")
        ? []
        : directory.endsWith("main")
          ? [entry("binary-amd64")]
          : directory.endsWith("stable")
            ? [entry("main")]
            : directory.endsWith("dists")
              ? [entry("stable")]
              : [entry("glusterfs_12.0_amd64.deb"), entry("dists")],
    ),
  });
  await expect(runPackageJob(noIndex)).rejects.toThrow("has no DEB repository index");
});

test("retains uncertain attempts without touching shared workers", async () => {
  const input = createInput({
    dispatch: async () => {
      throw new Error("lost Pod");
    },
  });
  await expect(runPackageJob(input)).rejects.toThrow("lost Pod");
  expect(input.reserveBuildWorker).not.toHaveBeenCalled();
  expect(input.signBuildProof).not.toHaveBeenCalled();
});
test("rejects a foreign release before candidate promotion", async () => {
  const input = createInput({
    run: async () => ({ stdout: "glusterfs\n12.0\n0.0.el9\nx86_64\nlinux\n" }),
  });
  await expect(runPackageJob(input)).rejects.toThrow("version does not match");
  expect(input.rename).not.toHaveBeenCalled();
  expect(input.runSmokePackage).not.toHaveBeenCalled();
  expect(input.recordSmokePassed).not.toHaveBeenCalled();
});
