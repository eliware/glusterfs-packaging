import { test, expect, jest } from "@jest/globals";
import runSelectedLaneImages from "../../../../../src/conductor/run/lane/images/build-selected.mjs";

test("builds selected image targets and records their results", async () => {
  const createImageWorkflowFields = jest.fn(async () => ({ package_candidate: "p1" }));
  const runLocalImageBuild = jest.fn(async () => ({ imageResultFile: "/work/result.json" }));
  const completeLaneImage = jest.fn(async () => ({ image: "repo:tag" }));
  const recordImage = jest.fn();
  const imageResults = await runSelectedLaneImages({
    lane: { id: "lane1", version: "1" },
    selected: {
      imageJobs: [{ distribution: "debian", baseKey: "debian", repositoryName: "gluster-debian" }],
    },
    publication: { packageProvenanceUrl: "provenance" },
    skipPublication: false,
    env: jest.fn(),
    createImageWorkflowFields,
    workspaceRoot: "/work",
    run: jest.fn(),
    repoRoot: "/repo",
    baseImages: {},
    baseImageDigests: {},
    runLocalImageBuild,
    runId: "run1",
    smokeIdentity: { requestId: "1234567890124", attempt: 1 },
    localStatus: jest.fn(),
    mkdir: jest.fn(),
    log: jest.fn(),
    withLocalStageLock: jest.fn(),
    createRequestId: jest.fn(),
    reserveBuildWorker: jest.fn(),
    createImageBuildContext: jest.fn(),
    runBuildctl: jest.fn(),
    exists: jest.fn(),
    rm: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn(),
    signal: undefined,
    completeLaneImage,
    assertValidationRecord: jest.fn(),
    markPublicationVerified: jest.fn(),
    writeImageProvenance: jest.fn(),
    recordImage,
  });

  expect(imageResults).toEqual([{ status: "fulfilled", value: { image: "repo:tag" } }]);
  expect(runLocalImageBuild).toHaveBeenCalledWith(
    expect.objectContaining({ distribution: "debian", image: "ghcr.io/eliware/gluster-debian:1" }),
  );
});

test("completes a reconciled image without starting another build", async () => {
  const recoveredResult = { image: "ghcr.io/eliware/gluster-debian:1", digest: "sha256:abc" };
  const runLocalImageBuild = jest.fn();
  const completeLaneImage = jest.fn(async () => ({ image: recoveredResult.image }));
  const imageResults = await runSelectedLaneImages({
    lane: { id: "lane1", version: "1" },
    selected: {
      imageJobs: [
        {
          distribution: "debian",
          baseKey: "debian",
          repositoryName: "gluster-debian",
          recoveredResult,
        },
      ],
    },
    publication: { packageProvenanceUrl: "provenance" },
    skipPublication: false,
    env: jest.fn(),
    createImageWorkflowFields: jest.fn(async () => ({ package_candidate: "p1" })),
    workspaceRoot: "/work",
    run: jest.fn(),
    repoRoot: "/repo",
    baseImages: {},
    baseImageDigests: {},
    runLocalImageBuild,
    runId: "run1",
    smokeIdentity: { requestId: "1234567890124", attempt: 1 },
    localStatus: jest.fn(),
    mkdir: jest.fn(),
    log: jest.fn(),
    withLocalStageLock: jest.fn(),
    createRequestId: jest.fn(),
    reserveBuildWorker: jest.fn(),
    createImageBuildContext: jest.fn(),
    runBuildctl: jest.fn(),
    exists: jest.fn(),
    rm: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn(),
    completeLaneImage,
    assertValidationRecord: jest.fn(),
    markPublicationVerified: jest.fn(),
    writeImageProvenance: jest.fn(),
    recordImage: jest.fn(),
  });
  expect(imageResults[0].status).toBe("fulfilled");
  expect(runLocalImageBuild).not.toHaveBeenCalled();
  expect(completeLaneImage).toHaveBeenCalledWith(
    expect.objectContaining({ recoveredImageResult: recoveredResult, imageResultFile: "" }),
  );
});
