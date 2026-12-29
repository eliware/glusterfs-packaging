import { expect, jest, test } from "@jest/globals";
import runPackageBuildKit from "../../../../src/conductor/run/package/buildkit.mjs";
import {
  builderImage,
  createInput,
  entry,
  lane,
} from "../../../../test-fixtures/conductor/package-buildkit.mjs";
import createSharedWorkerApi from "../../../../test-fixtures/shared-worker-api.mjs";

test("builds a direct package candidate with a complete BuildKit proof", async () => {
  const input = createInput();
  const result = await runPackageBuildKit(input);
  expect(input.createRequestId).toHaveBeenCalledTimes(1);
  expect(input.recordPendingBuild).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "123", attempt: 1, builderImage, fields: input.fields }),
  );
  expect(input.reserveBuildWorker).toHaveBeenCalledWith({ lane: lane.id });
  expect(input.runBuildctl).toHaveBeenCalledWith(
    expect.objectContaining({
      output: "/tmp/candidate.build-123-1",
      signal: input.reservation.signal,
      buildArgs: expect.arrayContaining([
        `NODE_RUNTIME_IMAGE=ghcr.io/eliware/centos10-node26@sha256:${"e".repeat(64)}`,
        `BUILDER_IMAGE=${builderImage}`,
        `SOURCE_COMMIT=${lane.sourceCommit}`,
      ]),
    }),
  );
  expect(input.reservation.verify).toHaveBeenCalledTimes(1);
  expect(input.reservation.release).toHaveBeenCalledTimes(1);
  expect(input.reservation.exclude).not.toHaveBeenCalled();
  expect(input.reservation.abandon).not.toHaveBeenCalled();
  expect(input.rename).toHaveBeenCalledWith("/tmp/candidate.build-123-1", "/tmp/candidate");
  expect(input.runSmokePackage).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "123", attempt: 1, candidateDir: "/tmp/candidate" }),
  );
  expect(result.build).toMatchObject({
    provider: "buildkit",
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

test("keeps a request identity and increments its attempt on direct build recovery", async () => {
  const input = createInput({
    pendingBuild: { status: "package-build-pending", request_id: "999", attempt: 3 },
  });
  const result = await runPackageBuildKit(input);
  expect(input.createRequestId).not.toHaveBeenCalled();
  expect(input.recordPendingBuild).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "999", attempt: 4 }),
  );
  expect(input.runBuildctl.mock.calls[0][0].output).toBe("/tmp/candidate.build-999-4");
  expect(result.attempt).toBe(4);
});

test("uses the image source root and no-op checkpoint callbacks by default", async () => {
  const input = createInput({
    sourceRoot: undefined,
    recordPendingBuild: undefined,
    recordSmokePassed: undefined,
  });
  await expect(runPackageBuildKit(input)).resolves.toMatchObject({ request_id: "123" });
  expect(input.createBuildContext).toHaveBeenCalledWith(
    expect.objectContaining({ sourceRoot: "/app" }),
  );
});

test("rejects invalid source, request, output, and package metadata before promotion", async () => {
  await expect(runPackageBuildKit(createInput({ env: () => "bad" }))).rejects.toThrow(
    "CONDUCTOR_SOURCE_REVISION must be a full commit SHA",
  );
  await expect(runPackageBuildKit(createInput({ nodeRuntimeDigest: "latest" }))).rejects.toThrow(
    "Node runtime must resolve to a SHA256 digest",
  );
  await expect(runPackageBuildKit(createInput({ nodeRuntimeDigest: undefined }))).rejects.toThrow(
    "Node runtime must resolve to a SHA256 digest",
  );
  await expect(
    runPackageBuildKit(createInput({ nodeRuntimeImage: "docker.io/node:26" })),
  ).rejects.toThrow("approved GHCR image");
  await expect(runPackageBuildKit(createInput({ nodeRuntimeImage: undefined }))).rejects.toThrow(
    "approved GHCR image",
  );
  await expect(runPackageBuildKit(createInput({ createRequestId: () => "uuid" }))).rejects.toThrow(
    "request ID must be decimal",
  );
  await expect(
    runPackageBuildKit(createInput({ createRequestId: () => undefined })),
  ).rejects.toThrow("request ID must be decimal");
  await expect(
    runPackageBuildKit(
      createInput({
        pendingBuild: { status: "package-build-pending", request_id: "123", attempt: -1 },
      }),
    ),
  ).rejects.toThrow("attempt must be a positive integer");
  const existingOutput = createInput({
    exists: jest.fn(async (file) => file.endsWith("build-123-1")),
  });
  await expect(runPackageBuildKit(existingOutput)).rejects.toThrow("build output already exists");
  expect(existingOutput.reserveBuildWorker).not.toHaveBeenCalled();

  const missingRpm = createInput({
    readdir: jest.fn(async (directory) =>
      directory.endsWith("repodata") ? [entry("repomd.xml")] : [entry("repodata")],
    ),
  });
  await expect(runPackageBuildKit(missingRpm)).rejects.toThrow("has no .rpm package");
  expect(missingRpm.reservation.release).toHaveBeenCalledTimes(1);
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
  await expect(runPackageBuildKit(missingMetadata)).rejects.toThrow("no RPM repository metadata");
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
  await expect(runPackageBuildKit(noDeb)).rejects.toThrow("has no .deb package");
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
  await expect(runPackageBuildKit(validDeb)).resolves.toMatchObject({
    build: { provider: "buildkit" },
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
  await expect(runPackageBuildKit(noIndex)).rejects.toThrow("has no DEB repository index");
});

test("excludes a worker when the interrupted BuildKit process may still run", async () => {
  const input = createInput({
    runBuildctl: async () => {
      throw new Error("BuildKit connection ended before termination was confirmed");
    },
  });
  await expect(runPackageBuildKit(input)).rejects.toThrow("termination was confirmed");
  expect(input.reservation.exclude).toHaveBeenCalledWith(
    `request 123, attempt 1, lane ${lane.id}: BuildKit termination is uncertain`,
  );
  expect(input.reservation.release).not.toHaveBeenCalled();
});

test("releases a worker when ownership fails before BuildKit starts", async () => {
  const error = Object.assign(new Error("worker Lease lost before build"), {
    remoteBuildMayBeRunning: false,
  });
  const input = createInput({ runBuildctl: async () => Promise.reject(error) });
  await expect(runPackageBuildKit(input)).rejects.toThrow("worker Lease lost before build");
  expect(input.reservation.release).toHaveBeenCalledTimes(1);
  expect(input.reservation.exclude).not.toHaveBeenCalled();
});

test("rejects output and skips package completion after a shared Lease owner changes", async () => {
  const api = createSharedWorkerApi();
  const workerApi = api.createApi();
  const input = createInput({
    reserveBuildWorker: ({ lane: laneId }) =>
      api.reserve(workerApi, [api.workers[0]], { lane: laneId }),
    runBuildctl: async () => {
      workerApi.objects.get("buildkit-1").spec.holderIdentity = "arc-owner";
    },
  });
  await expect(runPackageBuildKit(input)).rejects.toThrow("changed owners");
  expect(input.rename).not.toHaveBeenCalled();
  expect(input.signBuildProof).not.toHaveBeenCalled();
  expect(input.refreshCandidateManifest).not.toHaveBeenCalled();
  expect(input.runSmokePackage).not.toHaveBeenCalled();
  expect(workerApi.objects.get("buildkit-1").spec.holderIdentity).toBe("arc-owner");
});

test("rejects a foreign release before candidate promotion", async () => {
  const input = createInput({
    run: async () => ({ stdout: "glusterfs\n12.0\n0.0.el9\nx86_64\nlinux\n" }),
  });
  await expect(runPackageBuildKit(input)).rejects.toThrow("version does not match");
  expect(input.rename).not.toHaveBeenCalled();
  expect(input.runSmokePackage).not.toHaveBeenCalled();
  expect(input.recordSmokePassed).not.toHaveBeenCalled();
});
