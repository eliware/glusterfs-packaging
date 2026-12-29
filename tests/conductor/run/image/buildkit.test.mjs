import { expect, jest, test } from "@jest/globals";
import { Readable } from "node:stream";
import runBuildKitImage from "../../../../src/conductor/run/image/buildkit.mjs";
import expectedImageLabels from "../../../../src/conductor/image/expected-labels.mjs";
import { CONTAINER_CHECKS } from "../../../../src/validation-schema/checks.mjs";

const digest = `sha256:${"a".repeat(64)}`;
const lane = {
  id: "debian-stable",
  format: "deb",
  version: "12.0",
  sourceRef: "v12.0",
  sourceCommit: "b".repeat(40),
};
const fields = {
  image_tag: "ghcr.io/eliware/debian12-gluster:12.0",
  version: "12.0",
  package_candidate: "debian-stable-12.0",
  package_provenance: "https://repo/provenance.json",
  base_image: "debian:12-slim",
  base_image_digest: digest,
  source_ref: lane.sourceRef,
  source_commit: lane.sourceCommit,
  packaging_commit: "c".repeat(40),
  package_repository_root: "/published/deb",
  package_signing_key_root: "/published/keys",
  deb_repo_url: "https://repo/deb/",
  rpm_repo_url: "https://repo/rpm/",
  rpm_metadata_sha256: "d".repeat(64),
};

const createInput = (overrides = {}) => {
  const files = new Map();
  const worker = {
    id: "buildkit-a",
    builderDigest: `sha256:${"f".repeat(64)}`,
    signal: new AbortController().signal,
    verify: jest.fn(async () => {}),
    release: jest.fn(async () => {}),
    exclude: jest.fn(async () => {}),
    abandon: jest.fn(async () => {}),
  };
  let inspectionCount = 0;
  const labels = expectedImageLabels({
    lane: overrides.lane || lane,
    distribution: overrides.distribution || "debian",
    fields: overrides.fields || fields,
  });
  const selectedLane = overrides.lane || lane;
  const runId = overrides.runId || "1234567890123";
  const target = overrides.distribution || "debian";
  const run = jest.fn(async (command, args, options) => {
    if (command === "node") {
      const smokeDistribution = {
        "centos-stream": "centos-stream-10",
        rocky: "rocky-10",
        alma: "almalinux-10",
        oracle: "oracle-linux-10",
        debian: "debian-bookworm",
        ubuntu: "ubuntu-noble",
      }[target];
      files.set(
        options.env.CONTAINER_VALIDATION_FILE,
        Buffer.from(
          JSON.stringify({
            run_id: runId,
            smoke_job_result: {
              run_id: runId,
              lane: selectedLane.id,
              request_id: options.env.CONDUCTOR_SMOKE_REQUEST_ID,
              attempt: Number(options.env.CONDUCTOR_SMOKE_ATTEMPT),
              distribution: target,
              stage: "smoke-3",
              source_commit: selectedLane.sourceCommit,
              candidate_digest: digest,
              checks: {
                image_labels: {
                  status: "passed",
                  digest,
                  fields: Object.keys(labels),
                  values: labels,
                },
              },
            },
            checks: {
              ...Object.fromEntries(CONTAINER_CHECKS.map((name) => [name, { status: "passed" }])),
              image_labels: {
                status: "passed",
                digest,
                fields: Object.keys(labels),
                values: labels,
              },
            },
            distributions: [{ id: smokeDistribution, container_core: { status: "passed" } }],
          }),
        ),
      );
      return { stdout: "smoke passed" };
    }
    if (args[0] === "copy") return { stdout: "" };
    if (args.includes("--config"))
      return {
        stdout: JSON.stringify({ os: "linux", architecture: "amd64", config: { Labels: labels } }),
      };
    inspectionCount += 1;
    return { stdout: `sha256:${"a".repeat(64)} linux/amd64` };
  });
  const input = {
    lane,
    distribution: "debian",
    fields,
    repoRoot: "/repo",
    runId,
    workspaceRoot: "/workspace",
    imageResultFile: "/workspace/123/debian/image.json",
    imageBuildLog: "/workspace/123/debian/image.log",
    smokeEnvironment: { CONDUCTOR_GHCR_AUTH_FILE: "/secrets/containers-auth.json" },
    createRequestId: jest.fn(() => "1234567890124"),
    reserveBuildWorker: jest.fn(async () => worker),
    createImageBuildContext: jest.fn(async ({ contextRoot }) => ({
      context: contextRoot,
      dockerfile: `${contextRoot}/Dockerfile`,
      namedContexts: [
        { name: "package-repository", path: fields.package_repository_root },
        { name: "repository-key", path: fields.package_signing_key_root },
      ],
    })),
    runBuildctl: jest.fn(async () => {}),
    run,
    mkdir: jest.fn(async () => {}),
    exists: jest.fn(async () => false),
    rm: jest.fn(async () => {}),
    readFile: jest.fn(async (file) => files.get(file) || Buffer.from("{}")),
    writeFile: jest.fn(async (file, data) => files.set(file, Buffer.from(data))),
    openFile: jest.fn(() => Readable.from([Buffer.from("image-archive")])),
    signBuildProof: jest.fn(async ({ candidateDir, env }) => {
      env("CONDUCTOR_GHCR_AUTH_FILE");
      env("MISSING_VALUE");
      return {
        proofPath: `${candidateDir}/build-proof.json`,
        signaturePath: `${candidateDir}/build-proof.json.asc`,
      };
    }),
    verifyBuildProof: jest.fn(async () => true),
    skipPublication: false,
    signal: new AbortController().signal,
    worker,
    files,
    get inspectionCount() {
      return inspectionCount;
    },
    ...overrides,
  };
  return input;
};

test("builds an isolated OCI image, runs Smoke-3, and publishes by verified digest", async () => {
  const input = createInput();
  const result = await runBuildKitImage(input);
  expect(input.runBuildctl).toHaveBeenCalledWith(
    expect.objectContaining({
      output: "/workspace/1234567890123/debian-stable/image/exports/1234567890124-1.oci.tar",
      outputType: "oci",
      namedContexts: expect.arrayContaining([
        { name: "package-repository", path: "/published/deb" },
      ]),
    }),
  );
  expect(input.worker.release).toHaveBeenCalledTimes(1);
  expect(input.worker.abandon).not.toHaveBeenCalled();
  expect(input.signBuildProof).toHaveBeenCalledWith(
    expect.objectContaining({
      candidateDir: "/workspace/1234567890123/debian-stable/image/proofs/1234567890124/1",
      proof: expect.objectContaining({
        provider: "buildkit",
        request_id: "1234567890124",
        attempt: 1,
        manifest_digest: digest,
      }),
    }),
  );
  expect(input.verifyBuildProof).toHaveBeenCalledTimes(1);
  expect(input.run).toHaveBeenCalledWith(
    "node",
    ["/repo/bin/container-smoke-deb.mjs"],
    expect.objectContaining({
      env: expect.objectContaining({
        CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
        CONDUCTOR_SMOKE_ATTEMPT: "1",
        CONDUCTOR_SMOKE_DISTRIBUTION: "debian",
        IMAGE_DISTRIBUTION: "debian",
        IMAGE:
          "oci-archive:/workspace/1234567890123/debian-stable/image/exports/1234567890124-1.oci.tar:latest",
      }),
    }),
  );
  expect(input.writeFile).toHaveBeenCalledWith(
    input.imageResultFile,
    expect.stringContaining('"build": {'),
  );
  expect(result).toMatchObject({ requestId: "1234567890124", sourceDigest: digest });
});

test("keeps dry publication local and selects the RPM smoke script", async () => {
  const input = createInput({
    lane: { ...lane, format: "rpm" },
    distribution: "oracle",
    skipPublication: true,
  });
  await runBuildKitImage(input);
  expect(input.run).toHaveBeenCalledWith(
    "node",
    ["/repo/bin/container-smoke.mjs"],
    expect.any(Object),
  );
  expect(
    input.run.mock.calls.some(([command, args]) => command === "skopeo" && args[0] === "copy"),
  ).toBe(false);
  expect(input.writeFile.mock.calls.find(([file]) => file === input.imageResultFile)[1]).toContain(
    `"digest": "${digest}"`,
  );
});

test("reuses the request ID and increments the attempt after an image build retry", async () => {
  const input = createInput({ exists: async (file) => input.files.has(file) });
  await runBuildKitImage(input);
  input.runBuildctl.mockClear();
  input.signBuildProof.mockClear();
  input.run.mockClear();
  await runBuildKitImage(input);
  expect(input.signBuildProof).toHaveBeenCalledWith(
    expect.objectContaining({
      proof: expect.objectContaining({ request_id: "1234567890124", attempt: 2 }),
      candidateDir: "/workspace/1234567890123/debian-stable/image/proofs/1234567890124/2",
    }),
  );
  expect(input.run.mock.calls.find(([command]) => command === "node")[2].env).toMatchObject({
    CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
    CONDUCTOR_SMOKE_ATTEMPT: "2",
  });
});

test("rejects invalid request, stale output, and failed BuildKit export", async () => {
  await expect(runBuildKitImage(createInput({ createRequestId: () => "uuid" }))).rejects.toThrow(
    "request ID must be decimal",
  );
  await expect(runBuildKitImage(createInput({ createRequestId: () => undefined }))).rejects.toThrow(
    "request ID must be decimal",
  );
  const stale = createInput({
    exists: async (file) => file.endsWith("1234567890124-1.oci.tar"),
  });
  await expect(runBuildKitImage(stale)).rejects.toThrow("needs recovery");
  const staleProof = createInput({ exists: async (file) => file.includes("image/proofs") });
  await expect(runBuildKitImage(staleProof)).rejects.toThrow("image proof needs recovery");
  const failed = createInput({
    runBuildctl: async () => {
      throw new Error("BuildKit failed");
    },
  });
  await expect(runBuildKitImage(failed)).rejects.toThrow("BuildKit failed");
  expect(failed.worker.exclude).toHaveBeenCalledWith(
    `request 1234567890124, lane ${lane.id}: BuildKit export termination is uncertain`,
  );
  expect(failed.worker.release).not.toHaveBeenCalled();
  expect(failed.rm).toHaveBeenCalledWith(
    "/workspace/1234567890123/debian-stable/image/exports/1234567890124-1.oci.tar",
    { force: true },
  );
});

test("rejects bad image metadata, missing smoke output, and publication errors", async () => {
  const badDigest = createInput({
    run: jest.fn(async () => ({ stdout: "bad digest linux/amd64" })),
  });
  await expect(runBuildKitImage(badDigest)).rejects.toThrow("invalid SHA256 digest");
  expect(badDigest.worker.release).toHaveBeenCalled();
  const missingValidation = createInput({
    run: jest.fn(async (command, args) =>
      command === "node"
        ? { stdout: "smoke passed" }
        : args.includes("--config")
          ? {
              stdout: JSON.stringify({
                os: "linux",
                architecture: "amd64",
                config: { Labels: expectedImageLabels({ lane, distribution: "debian", fields }) },
              }),
            }
          : { stdout: `sha256:${"a".repeat(64)} linux/amd64` },
    ),
    readFile: async () => "not json",
  });
  await expect(runBuildKitImage(missingValidation)).rejects.toThrow("JSON");
  const noAuth = createInput({ smokeEnvironment: {} });
  await expect(runBuildKitImage(noAuth)).rejects.toThrow("auth file is required");
});
