import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import createLifecycleImageStage from "../../../../src/conductor/kubernetes/lifecycle/image-stage.mjs";

const { getCandidateDigest, getExpectedImageLabels, recordImageLabelProof, stageCandidateImage } =
  createLifecycleImageStage({
    listCandidateFiles: jest.fn(async () => [{ path: "package.rpm", bytes: 7, sha256: "digest" }]),
  });

test("reads expected labels only for Smoke-3", () => {
  expect(getExpectedImageLabels("smoke-2", {})).toEqual({});
  expect(
    getExpectedImageLabels("smoke-3", { CONDUCTOR_SMOKE_EXPECTED_LABELS: '{"revision":"a"}' }),
  ).toEqual({
    revision: "a",
  });
});

test.each([undefined, "[]"])("rejects invalid Smoke-3 expected labels: %s", (labels) => {
  const environment = {};
  if (labels !== undefined) environment.CONDUCTOR_SMOKE_EXPECTED_LABELS = labels;
  expect(() => getExpectedImageLabels("smoke-3", environment)).toThrow(
    labels === undefined ? "labels are required" : "must be an object",
  );
});

test("stages an image with its request identity and expected labels", async () => {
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

test("uses the staged image digest when no package repository exists", async () => {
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
});

test("uses the pinned image digest for Smoke-3 even when a package repository exists", async () => {
  await expect(
    getCandidateDigest({
      repoDir: "/repo",
      candidateDir: "/candidate",
      pinned: `registry/image@sha256:${"a".repeat(64)}`,
      stage: "smoke-3",
    }),
  ).resolves.toBe(`sha256:${"a".repeat(64)}`);
});

test("records verified image labels for the staged digest", () => {
  const smokeValidation = {
    checks: {},
    smoke_job_result: { checks: {} },
  };
  expect(
    recordImageLabelProof({
      smokeValidation,
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      expectedLabels: { revision: "a" },
      actualLabels: { revision: "a" },
    }),
  ).toEqual({
    checks: {
      image_labels: {
        status: "passed",
        digest: `sha256:${"b".repeat(64)}`,
        fields: ["revision"],
        values: { revision: "a" },
      },
    },
    smoke_job_result: {
      checks: {
        image_labels: {
          status: "passed",
          digest: `sha256:${"b".repeat(64)}`,
          fields: ["revision"],
          values: { revision: "a" },
        },
      },
    },
  });
});

test("rejects label values that differ from the inspected image", () => {
  expect(() =>
    recordImageLabelProof({
      smokeValidation: { checks: {}, smoke_job_result: { checks: {} } },
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      expectedLabels: { revision: "a" },
      actualLabels: { revision: "other" },
    }),
  ).toThrow("image labels failed validation");
});

test.each(["registry/image@sha256:bad", "registry/image"])(
  "rejects a staged image without an exact digest: %s",
  (pinned) => {
    expect(() =>
      recordImageLabelProof({ smokeValidation: {}, pinned, expectedLabels: {} }),
    ).toThrow("no verified digest");
  },
);

test("rejects invalid result checks before recording image labels", () => {
  expect(() =>
    recordImageLabelProof({
      smokeValidation: { checks: [] },
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      expectedLabels: {},
    }),
  ).toThrow("checks must be an object");
});

test("rejects invalid observed checks before recording image labels", () => {
  expect(() =>
    recordImageLabelProof({
      smokeValidation: { checks: {}, smoke_job_result: { checks: [] } },
      pinned: `registry/image@sha256:${"b".repeat(64)}`,
      expectedLabels: { revision: "a" },
      actualLabels: { revision: "a" },
    }),
  ).toThrow("observed checks must be an object");
});
