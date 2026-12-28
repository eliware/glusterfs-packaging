import { test, expect, jest } from "@jest/globals";
import writeImageProvenance from "../../../../src/conductor/write/image/provenance.mjs";

test("writes, verifies, and removes image provenance inputs", async () => {
  const runInteractive = jest.fn(async () => {});
  const rm = jest.fn(async () => {});
  const writeFile = jest.fn(async () => {});
  const result = await writeImageProvenance({
    lane: { id: "lane1", channel: "stable", version: "1", sourceRef: "main", sourceCommit: "abc" },
    imageResult: {
      image: "repo:tag",
      digest: "sha256:a",
      container_validation: { status: "passed" },
      build_log: "/build.log",
      build: { schema: 1, provider: "buildkit" },
      build_proof_file: "/workspace/build-proof.json",
      build_proof_signature_file: "/workspace/build-proof.json.asc",
      run_id: 8,
    },
    distribution: "debian",
    packageProvenanceUrl: "https://repo/provenance.json",
    env: () => "/publication",
    runId: "run1",
    repoRoot: "/repo",
    mkdir: async () => {},
    writeFile,
    exists: async () => true,
    runInteractive,
    rm,
  });
  expect(result).toContain("/lane1/debian/provenance.json");
  expect(runInteractive).toHaveBeenCalledTimes(2);
  expect(runInteractive.mock.calls[0][1]).toEqual(
    expect.arrayContaining([
      "build-proof",
      "/workspace/build-proof.json",
      "build-proof-signature",
      "/workspace/build-proof.json.asc",
    ]),
  );
  expect(rm).toHaveBeenCalledTimes(2);
});

test("omits the build log asset when it does not exist", async () => {
  const runInteractive = jest.fn(async () => {});
  await writeImageProvenance({
    lane: { id: "lane1", channel: "stable", version: "1", sourceRef: "main", sourceCommit: "abc" },
    imageResult: { image: "repo:tag", digest: "sha256:a" },
    distribution: "debian",
    packageProvenanceUrl: "url",
    env: () => "/publication",
    runId: "r",
    repoRoot: "/repo",
    mkdir: async () => {},
    writeFile: async () => {},
    exists: async () => false,
    runInteractive,
    rm: async () => {},
  });
  expect(runInteractive.mock.calls[0][1]).not.toContain("image-build-log");
});

test("rejects direct image provenance without both proof assets", async () => {
  await expect(
    writeImageProvenance({
      lane: {
        id: "lane1",
        channel: "stable",
        version: "1",
        sourceRef: "main",
        sourceCommit: "abc",
      },
      imageResult: {
        image: "repo:tag",
        digest: "sha256:a",
        build: { schema: 1, provider: "buildkit" },
        build_proof_file: "/workspace/build-proof.json",
        build_proof_signature_file: "/workspace/build-proof.json.asc",
      },
      distribution: "debian",
      packageProvenanceUrl: "url",
      env: () => "/publication",
      runId: "r",
      repoRoot: "/repo",
      mkdir: async () => {},
      writeFile: async () => {},
      exists: async () => false,
      runInteractive: jest.fn(),
      rm: async () => {},
    }),
  ).rejects.toThrow("proof and signature files are required");
});
