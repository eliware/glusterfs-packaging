import { test, expect, jest } from "@jest/globals";
import runLaneImages from "../../../../src/conductor/run/lane/images.mjs";
import recordLaneImageResults from "../../../../src/conductor/record/lane-image-results.mjs";

const setup = (targets = []) => {
  const recordImage = jest.fn(async () => {});
  const createImageWorkflowFields = jest.fn(async () => ({
    image_tag: "ghcr.io/eliware/gluster-debian:1",
    package_candidate: "p1",
    package_provenance: "prov",
    packaging_commit: "commit",
  }));
  const runLocalImageBuild = jest.fn(async () => ({ imageResultFile: "/work/result.json" }));
  const completeLaneImage = jest.fn(async () => ({
    distribution: "debian",
    imageResult: { image: "repo:tag" },
    imageCheckpoint: { status: "published" },
  }));
  const recordLaneImageResults = jest.fn(async ({ images }) => ({
    checkpoint: {},
    images,
    imageFailures: [],
  }));
  return {
    lane: { id: "lane1", version: "1" },
    checkpoint: {},
    packageCheckpoint: null,
    packageRecord: {},
    skipPublication: false,
    env: (_name, fallback) => fallback,
    packageRepositoryUrl: () => "/repo/",
    packageCandidateForPublication: () => "p1",
    publishedRepositoryPath: () => "/repo/Release",
    exists: async () => true,
    run: jest.fn(async () => ({ stdout: "sha256:a" })),
    log: jest.fn(),
    prepareLaneImagePublication: async () => ({
      packageProvenanceUrl: "prov",
      publishedCandidate: "p1",
      rpmRepoUrl: "rpm",
      debRepository: "deb",
    }),
    selectLaneImageJobs: async () => ({ images: [{ image: "cached" }], imageJobs: targets }),
    imageTargetsForLane: () => targets,
    imageInputsMatch: jest.fn(),
    baseImages: {},
    baseImageDigests: {},
    enqueuePublication: jest.fn(),
    repoRoot: "/repo",
    runId: "r1",
    smokeIdentity: { requestId: "1234567890124", attempt: 2 },
    runInteractive: jest.fn(),
    tempDir: jest.fn(),
    validationFile: "/validation",
    createLaneImageRecorder: jest.fn(() => recordImage),
    createImageWorkflowFields,
    runLocalImageBuild,
    completeLaneImage,
    recordLaneImageResults,
    workspaceRoot: "/work",
    localStatus: jest.fn(),
    withLocalStageLock: jest.fn(),
    readFile: jest.fn(),
    assertValidationRecord: jest.fn(),
    markPublicationVerified: jest.fn(),
    writeImageProvenance: jest.fn(),
    writeImageFailureProvenance: jest.fn(),
    saveStageCheckpoint: jest.fn(),
    notifyConductor: jest.fn(),
    mkdir: jest.fn(),
    recordImage,
    recordLaneImageResultsMock: recordLaneImageResults,
  };
};

test("reuses checkpoints when no image target needs a build", async () => {
  const input = setup();
  const result = await runLaneImages(input);
  expect(result).toMatchObject({ imagesChanged: false, images: [{ image: "cached" }] });
  expect(input.createImageWorkflowFields).not.toHaveBeenCalled();
});

test("builds and records selected image targets", async () => {
  const input = setup([["debian", "debian", "gluster-debian"]]);
  const result = await runLaneImages(input);
  expect(result.imagesChanged).toBe(true);
  expect(input.createImageWorkflowFields).toHaveBeenCalled();
  expect(input.runLocalImageBuild).toHaveBeenCalled();
  expect(input.runLocalImageBuild).toHaveBeenCalledWith(
    expect.objectContaining({
      smokeIdentity: { requestId: "1234567890124", attempt: 2 },
    }),
  );
  expect(input.completeLaneImage).toHaveBeenCalledWith(
    expect.objectContaining({
      fields: expect.objectContaining({ package_provenance: "prov", package_candidate: "p1" }),
    }),
  );
  expect(input.recordLaneImageResultsMock).toHaveBeenCalled();
});

test("records failed optional image work as a changed checkpoint", async () => {
  const target = { distribution: "debian", baseKey: "debian", repositoryName: "gluster-debian" };
  const input = setup([target]);
  input.runLocalImageBuild = jest.fn(async () => {
    const error = new Error("image build failed");
    error.base_key = "debian";
    throw error;
  });
  input.recordLaneImageResults = recordLaneImageResults;
  input.writeImageFailureProvenance = jest.fn(async () => "/provenance/failure.json");
  input.saveStageCheckpoint = jest.fn(async () => {});

  const result = await runLaneImages(input);

  expect(result.imagesChanged).toBe(true);
  expect(result.imageFailures).toMatchObject([
    { distribution: "debian", status: "failed", provenance: "/provenance/failure.json" },
  ]);
  expect(input.saveStageCheckpoint).toHaveBeenCalled();
});

test.each([true, false])(
  "discards settled image results after Lease loss, success=%s",
  async (success) => {
    const target = { distribution: "debian", baseKey: "debian", repositoryName: "gluster-debian" };
    const input = setup([target]);
    let held = true;
    input.verifyAuthority = async () => {
      if (!held) throw new Error("lost authority");
    };
    input.runLocalImageBuild = async () => {
      held = false;
      if (!success) throw new Error("failed build");
      return { imageResultFile: "late" };
    };
    await expect(runLaneImages(input)).rejects.toThrow("lost authority");
    for (const fn of [
      input.recordLaneImageResults,
      input.completeLaneImage,
      input.writeImageProvenance,
      input.writeImageFailureProvenance,
      input.saveStageCheckpoint,
    ])
      expect(fn).not.toHaveBeenCalled();
  },
);

test("does not save a failure checkpoint for a lost worker", async () => {
  const input = setup([
    { distribution: "debian", baseKey: "debian", repositoryName: "gluster-debian" },
  ]);
  input.runLocalImageBuild.mockRejectedValue(
    Object.assign(new Error("expired"), { workerAuthorityLost: true }),
  );
  await expect(runLaneImages(input)).rejects.toThrow("expired");
  expect(input.recordLaneImageResults).not.toHaveBeenCalled();
});
