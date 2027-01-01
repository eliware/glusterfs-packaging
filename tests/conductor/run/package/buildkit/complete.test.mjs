import { expect, jest, test } from "@jest/globals";
import completePackageBuild from "../../../../../src/conductor/run/package/buildkit/complete.mjs";
import { createHash } from "node:crypto";

const file = Buffer.from("rpm contents");
const digest = createHash("sha256").update(file).digest("hex");
const outputFile = { name: "glusterfs.rpm", data: file, sha256: digest };

const createInput = (overrides = {}) => {
  const disk = new Map([["/tmp/build/glusterfs.rpm", file]]);
  const writeFile = jest.fn(async (filePath, data) => disk.set(filePath, Buffer.from(data)));
  const refreshCandidateManifest = jest.fn(async ({ candidateDir }) => {
    disk.set(`${candidateDir}/.candidate-manifest.json`, Buffer.from("manifest"));
    disk.set(`${candidateDir}/.candidate-ready.json`, Buffer.from("ready"));
  });
  return {
    lane: {
      id: "epel10-stable",
      format: "rpm",
      channel: "stable",
      sourceRef: "v12.0",
      sourceCommit: "a".repeat(40),
      version: "12.0",
      packageVersion: "12.0-1",
      distribution: "epel10",
    },
    job: { job_uid: "job", pod_uid: "pod", run_id: "44", bundle_sha256: "a".repeat(64) },
    fields: { candidate_dir: "/tmp/candidate", conductor_run_id: "44" },
    output: "/tmp/build",
    files: [outputFile],
    requestId: "123",
    attempt: 1,
    conductorRevision: "c".repeat(40),
    builderImage: `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"b".repeat(64)}`,
    nodeRuntimeDigest: `sha256:${"e".repeat(64)}`,
    buildArgs: [
      "PACKAGE_FORMAT=rpm",
      `NODE_RUNTIME_IMAGE=ghcr.io/eliware/centos10-node26@sha256:${"e".repeat(64)}`,
    ],
    readFile: jest.fn(async (filePath) => disk.get(filePath) || Buffer.from("build log")),
    writeFile,
    readdir: jest.fn(async (directory) =>
      [...disk.entries()]
        .filter(([filePath]) => filePath.startsWith(`${directory}/`))
        .map(([filePath]) => ({
          name: filePath.slice(directory.length + 1),
          isFile: () => true,
          isDirectory: () => false,
          isSymbolicLink: () => false,
        })),
    ),
    stat: jest.fn(async (filePath) => ({ size: disk.get(filePath).length })),
    rename: jest.fn(async () => {}),
    exists: jest.fn(async () => false),
    refreshCandidateManifest,
    runSmokePackage: jest.fn(async () => ({ passed: true })),
    recordSmokePassed: jest.fn(async () => {}),
    signBuildProof: jest.fn(async ({ candidateDir, proof, writeFile: write }) => {
      await write(`${candidateDir}/build-proof.json`, `${JSON.stringify(proof)}\n`);
      await write(`${candidateDir}/build-proof.json.asc`, "signature");
    }),
    verifyBuildProof: jest.fn(async () => true),
    env: jest.fn(() => "test-key"),
    run: jest.fn(),
    disk,
    ...overrides,
  };
};

test("verifies and promotes a direct candidate before smoke checks", async () => {
  const input = createInput();
  const result = await completePackageBuild(input);
  expect(input.signBuildProof).toHaveBeenCalledWith(
    expect.objectContaining({ candidateDir: "/tmp/build", format: "rpm" }),
  );
  expect(input.verifyBuildProof).toHaveBeenCalledWith({
    candidateDir: "/tmp/build",
    run: input.run,
  });
  expect(input.rename).toHaveBeenCalledWith("/tmp/build", "/tmp/candidate");
  expect(input.runSmokePackage).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "123", attempt: 1, candidateDir: "/tmp/candidate" }),
  );
  expect(input.recordSmokePassed).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: "123", attempt: 1, lane: input.lane }),
  );
  expect(result).toMatchObject({
    request_id: "123",
    attempt: 1,
    smoke_stage: "smoke-1",
    validation: { passed: true },
  });
});

test("preserves an existing candidate path for explicit recovery", async () => {
  const input = createInput({ exists: jest.fn(async () => true) });
  await expect(completePackageBuild(input)).rejects.toThrow("candidate path already exists");
  expect(input.rename).not.toHaveBeenCalled();
  expect(input.runSmokePackage).not.toHaveBeenCalled();
});
