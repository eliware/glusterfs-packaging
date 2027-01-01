import { expect, jest, test } from "@jest/globals";
import runPackageJob from "../../../../src/conductor/run/package/job.mjs";
import {
  builderImage,
  createInput,
  entry,
  lane,
} from "../../../../test-fixtures/conductor/package-local.mjs";

test("builds a direct package candidate with a complete conductor proof", async () => {
  const input = createInput();
  const result = await runPackageJob(input);
  expect(input.createRequestId).toHaveBeenCalledTimes(1);
  expect(input.recordPendingBuild).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "123", attempt: 1, builderImage, fields: input.fields }),
  );
  expect(input.dispatch).toHaveBeenCalledWith(
    expect.objectContaining({ output: "/tmp/candidate.build-123-1" }),
  );
  expect(input.rename).toHaveBeenCalledWith("/tmp/candidate.build-123-1", "/tmp/candidate");
  expect(input.runSmokePackage).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "123", attempt: 1, candidateDir: "/tmp/candidate" }),
  );
  expect(result.build).toMatchObject({
    provider: "conductor",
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
});

test("uses the image source root and no-op checkpoint callbacks by default", async () => {
  const input = createInput({
    sourceRoot: undefined,
    recordPendingBuild: undefined,
    recordSmokePassed: undefined,
  });
  await expect(runPackageJob(input)).resolves.toMatchObject({ request_id: "123" });
});

test("rejects invalid source, request, output, and package metadata before promotion", async () => {
  await expect(runPackageJob(createInput({ env: () => "bad" }))).rejects.toThrow(
    "CONDUCTOR_SOURCE_REVISION must be a full commit SHA",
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

  const missingRpm = createInput({
    readdir: jest.fn(async (directory) =>
      directory.endsWith("repodata") ? [entry("repomd.xml")] : [entry("repodata")],
    ),
  });
  await expect(runPackageJob(missingRpm)).rejects.toThrow("has no .rpm package");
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

test("stops before signing after a local failure", async () => {
  const input = createInput({
    dispatch: async () => {
      throw new Error("build interrupted");
    },
  });
  await expect(runPackageJob(input)).rejects.toThrow("build interrupted");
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

test("rejects a missing source before a Job can write", async () => {
  const input = createInput({ verifyStorage: undefined });
  await expect(runPackageJob(input)).rejects.toThrow(/Gluster|GLUSTER_EXPECTED_SOURCE/);
  expect(input.mkdir).not.toHaveBeenCalled();
});
test.each([true, false])(
  "retains the candidate after smoke failure with terminal status %s",
  async (terminalSmokeFailure) => {
    const error = Object.assign(new Error("smoke failed"), { terminalSmokeFailure });
    const recordFailedBuild = jest.fn();
    const input = createInput({
      recordFailedBuild,
      runSmokePackage: jest.fn().mockRejectedValue(error),
    });
    input.exists.mockImplementation(
      async (file) => file === input.fields.candidate_dir && input.rename.mock.calls.length > 0,
    );
    await expect(runPackageJob(input)).rejects.toThrow("smoke failed");
    expect(recordFailedBuild).toHaveBeenCalledTimes(terminalSmokeFailure ? 1 : 0);
  },
);

test("preserves pending output when the conductor loses its Lease during compilation", async () => {
  const controller = new AbortController();
  const input = createInput({
    signal: controller.signal,
    dispatch: async () => {
      controller.abort();
      throw new Error("Lease lost");
    },
    recordFailedBuild: jest.fn(),
  });
  await expect(runPackageJob(input)).rejects.toThrow("Lease lost");
  expect(input.rm).not.toHaveBeenCalled();
  expect(input.recordFailedBuild).not.toHaveBeenCalled();
  expect(input.signBuildProof).not.toHaveBeenCalled();
});
