import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import createLifecycleCandidate from "../../../../src/conductor/kubernetes/lifecycle/candidate.mjs";

const files = jest.fn(async () => [{ path: "package.rpm", bytes: 7, sha256: "digest" }]);
const { getCandidateDigest, stageCandidateImage } = createLifecycleCandidate({
  listCandidateFiles: files,
});

test("uses default candidate file support", async () => {
  await expect(
    createLifecycleCandidate().getCandidateDigest({
      stage: "smoke-3",
      pinned: `registry/image@sha256:${"a".repeat(64)}`,
    }),
  ).resolves.toBe(`sha256:${"a".repeat(64)}`);
});

test("delegates staging with the request and expected labels", async () => {
  const stage = jest.fn(async () => "registry/image@sha256:digest");
  await expect(
    stageCandidateImage({
      stage,
      image: "registry/image:tag",
      repoDir: "/repo",
      requestId: "request-1",
      environment: { MODE: "test" },
      expectedLabels: { revision: "a" },
    }),
  ).resolves.toBe("registry/image@sha256:digest");
  expect(stage).toHaveBeenCalledWith({
    image: "registry/image:tag",
    repoDir: "/repo",
    requestId: "request-1",
    environment: { MODE: "test" },
    expectedLabels: { revision: "a" },
  });
});

test("uses a pinned image digest when no package repository exists", async () => {
  await expect(
    getCandidateDigest({ pinned: `registry/image@sha256:${"a".repeat(64)}` }),
  ).resolves.toBe(`sha256:${"a".repeat(64)}`);
});

test("hashes the copied package repository file list", async () => {
  const digest = createHash("sha256")
    .update(JSON.stringify([{ path: "package.rpm", bytes: 7, sha256: "digest" }]))
    .digest("hex");
  await expect(
    getCandidateDigest({
      repoDir: "/repo",
      candidateDir: "/candidate",
      pinned: "registry/image@sha256:x",
    }),
  ).resolves.toBe(`sha256:${digest}`);
  expect(files).toHaveBeenCalledWith("/candidate");
});

test("uses the staged image digest for Smoke-3", async () => {
  await expect(
    getCandidateDigest({
      repoDir: "/repo",
      candidateDir: "/candidate",
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      stage: "smoke-3",
    }),
  ).resolves.toBe(`sha256:${"b".repeat(64)}`);
});
