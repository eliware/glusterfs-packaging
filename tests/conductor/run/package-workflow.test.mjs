import { createHash } from "node:crypto";
import { test, expect, jest } from "@jest/globals";
import runPackageWorkflow from "../../../src/conductor/run/package-workflow.mjs";
import zip from "../../../test-fixtures/package-workflow-archive.mjs";

const sha = (buffer) => createHash("sha256").update(buffer).digest("hex");
const sourceCommit = "b".repeat(40);
const conductorRevision = "c".repeat(40);
const workflowRevision = "a".repeat(40);
const requestId = "11111111-1111-4111-8111-111111111111";
const builderImage = `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"d".repeat(64)}`;
const artifactName = `package-candidate-${requestId}`;
const lane = {
  id: "epel10-stable",
  format: "rpm",
  channel: "stable",
  sourceRef: "v11.2",
  sourceCommit,
  version: "11.2",
  packageVersion: "11.2-1",
  distribution: "epel10",
  suite: "",
};

function setup({ digestOverride, resultSourceCommit = sourceCommit, resultBuilderOverride } = {}) {
  let activeLane = lane;
  const values = {
    CONDUCTOR_SOURCE_REVISION: conductorRevision,
    CONDUCTOR_WORKFLOW_REF: "main",
    RPM_BUILDER_IMAGE: builderImage,
    DEBIAN_BUILDER_IMAGE: builderImage,
    UBUNTU_BUILDER_IMAGE: builderImage,
  };
  const selectedBuilder = () => {
    if (activeLane.format === "rpm") return values.RPM_BUILDER_IMAGE;
    return activeLane.distribution === "ubuntu"
      ? values.UBUNTU_BUILDER_IMAGE
      : values.DEBIAN_BUILDER_IMAGE;
  };
  const env = jest.fn((name, fallback) => values[name] ?? fallback);
  const makeArchive = () => {
    const result = {
      source_commit: resultSourceCommit,
      builder_image: resultBuilderOverride || selectedBuilder(),
    };
    const resultData = Buffer.from(JSON.stringify(result));
    const packageData = Buffer.from("rpm-payload");
    const bundleData = Buffer.from(
      JSON.stringify({
        request_id: requestId,
        lane: activeLane.id,
        source_commit: sourceCommit,
        workflow_revision: workflowRevision,
        conductor_revision: conductorRevision,
        builder_image: selectedBuilder(),
        run_id: "123",
        attempt: 2,
        files: [
          { name: "result.json", sha256: sha(resultData) },
          { name: "rpm/package.rpm", sha256: sha(packageData) },
        ],
      }),
    );
    const bytes = zip([
      ["bundle.json", bundleData],
      ["result.json", resultData],
      ["rpm/package.rpm", packageData],
    ]);
    return { bytes, result };
  };
  const actions = {
    resolveWorkflowRevision: jest.fn(async () => workflowRevision),
    dispatch: jest.fn(async () => {}),
    waitForRun: jest.fn(async () => ({ id: 123, run_attempt: 2 })),
    downloadArtifact: jest.fn(async () => {
      const { bytes } = makeArchive();
      return {
        bytes,
        artifact: { digest: digestOverride || `sha256:${sha(bytes)}` },
      };
    }),
  };
  const files = new Map();
  const mkdir = jest.fn(async () => {});
  const writeFile = jest.fn(async (file, data) => files.set(file, Buffer.from(data)));
  const readFile = jest.fn(async (file, encoding) => {
    if (!files.has(file)) {
      const error = new Error("missing candidate file");
      error.code = "ENOENT";
      throw error;
    }
    const data = files.get(file);
    return encoding ? data.toString(encoding) : data;
  });
  const runSmokePackage = jest.fn(async () => ({
    run_id: "run-1",
    checks: { install: { status: "passed" } },
    distributions: [{ id: "epel10", package_core: { status: "passed" } }],
  }));
  const refreshCandidateManifest = jest.fn(async () => ({}));
  const fields = { candidate_dir: "/candidate/request-1", conductor_run_id: "run-1" };
  return {
    actions,
    env,
    fields,
    files,
    input: {
      lane,
      fields,
      actions,
      env,
      randomUUID: () => requestId,
      mkdir,
      writeFile,
      readFile,
      runSmokePackage,
      refreshCandidateManifest,
    },
    mkdir,
    readFile,
    runSmokePackage,
    refreshCandidateManifest,
    values,
    setLane: (value) => {
      activeLane = value;
    },
    writeFile,
  };
}

test("dispatches, verifies, and writes the complete candidate artifact", async () => {
  const setupData = setup();
  const result = await runPackageWorkflow(setupData.input);
  expect(setupData.actions.resolveWorkflowRevision).toHaveBeenCalledWith("main", undefined);
  expect(setupData.actions.dispatch).toHaveBeenCalledWith(
    expect.objectContaining({
      workflow: "rpm-package-build.yml",
      ref: "main",
      inputs: expect.objectContaining({
        request_id: requestId,
        source_commit: sourceCommit,
        workflow_revision: workflowRevision,
        builder_image: builderImage,
      }),
    }),
  );
  expect(setupData.actions.waitForRun).toHaveBeenCalledWith({
    workflow: "rpm-package-build.yml",
    requestId,
    workflowRevision,
    signal: undefined,
  });
  expect(setupData.actions.downloadArtifact).toHaveBeenCalledWith({
    runId: 123,
    name: artifactName,
    signal: undefined,
  });
  expect(result).toMatchObject({
    source_commit: sourceCommit,
    request_id: requestId,
    workflow_revision: workflowRevision,
    conductor_revision: conductorRevision,
    run_id: 123,
    run_attempt: 2,
  });
  expect([...setupData.files.keys()]).toEqual([
    "/candidate/request-1/bundle.json",
    "/candidate/request-1/result.json",
    "/candidate/request-1/rpm/package.rpm",
    "/candidate/request-1/validation.json",
  ]);
  expect(setupData.runSmokePackage).toHaveBeenCalledWith(
    expect.objectContaining({
      lane,
      runId: "run-1",
      requestId,
      candidateDir: "/candidate/request-1",
      builderImage,
    }),
  );
});

test("records the pending workflow before dispatch and Smoke-1 after validation", async () => {
  const setupData = setup();
  const recordPendingWorkflow = jest.fn(async () => {});
  const recordSmokePassed = jest.fn(async () => {});
  setupData.input.recordPendingWorkflow = recordPendingWorkflow;
  setupData.input.recordSmokePassed = recordSmokePassed;
  await runPackageWorkflow(setupData.input);
  expect(recordPendingWorkflow.mock.invocationCallOrder[0]).toBeLessThan(
    setupData.actions.dispatch.mock.invocationCallOrder[0],
  );
  expect(recordSmokePassed).toHaveBeenCalledWith(
    expect.objectContaining({
      requestId,
      candidateDir: "/candidate/request-1",
      validation: expect.objectContaining({ run_id: "run-1" }),
    }),
  );
});

test("selects the DEB workflow and Debian builder digest for Debian lanes", async () => {
  const setupData = setup();
  const debBuilder = `ghcr.io/eliware/glusterfs-debian-bookworm-package-builder@sha256:${"e".repeat(64)}`;
  setupData.input.lane = { ...lane, format: "deb", distribution: "debian", suite: "bookworm" };
  setupData.setLane(setupData.input.lane);
  setupData.values.DEBIAN_BUILDER_IMAGE = debBuilder;
  await runPackageWorkflow(setupData.input);
  expect(setupData.actions.dispatch).toHaveBeenCalledWith(
    expect.objectContaining({
      workflow: "deb-package-build.yml",
      inputs: expect.objectContaining({
        target_os: "debian",
        deb_suite: "bookworm",
        builder_image: debBuilder,
      }),
    }),
  );
});

test("rejects unsupported package distributions before workflow dispatch", async () => {
  const setupData = setup();
  setupData.input.lane = { ...lane, format: "deb", suite: "bookworm" };
  await expect(runPackageWorkflow(setupData.input)).rejects.toThrow(
    "unsupported package lane: deb/epel10",
  );
  expect(setupData.actions.dispatch).not.toHaveBeenCalled();
});

test("selects the Ubuntu builder image for Ubuntu lanes", async () => {
  const setupData = setup();
  const ubuntuBuilder = `ghcr.io/eliware/glusterfs-ubuntu-noble-package-builder@sha256:${"f".repeat(64)}`;
  setupData.input.lane = { ...lane, format: "deb", distribution: "ubuntu", suite: "noble" };
  setupData.setLane(setupData.input.lane);
  setupData.values.UBUNTU_BUILDER_IMAGE = ubuntuBuilder;
  await runPackageWorkflow(setupData.input);
  expect(setupData.actions.dispatch).toHaveBeenCalledWith(
    expect.objectContaining({
      workflow: "deb-package-build.yml",
      inputs: expect.objectContaining({
        target_os: "ubuntu",
        deb_suite: "noble",
        builder_image: ubuntuBuilder,
      }),
    }),
  );
});

test("rejects invalid revisions, refs, and mutable builder references before dispatch", async () => {
  const invalidRevision = setup();
  invalidRevision.values.CONDUCTOR_SOURCE_REVISION = "bad";
  delete invalidRevision.input.randomUUID;
  delete invalidRevision.input.refreshCandidateManifest;
  await expect(runPackageWorkflow(invalidRevision.input)).rejects.toThrow("full commit SHA");
  expect(invalidRevision.actions.resolveWorkflowRevision).not.toHaveBeenCalled();
  const mutable = setup();
  mutable.values.RPM_BUILDER_IMAGE = "ghcr.io/eliware/glusterfs-el10-package-builder:latest";
  await expect(runPackageWorkflow(mutable.input)).rejects.toThrow("approved builder image");
  const wrongRef = setup();
  wrongRef.values.CONDUCTOR_WORKFLOW_REF = "feature";
  await expect(runPackageWorkflow(wrongRef.input)).rejects.toThrow("protected main");
  const defaultRef = setup();
  delete defaultRef.values.CONDUCTOR_WORKFLOW_REF;
  await runPackageWorkflow(defaultRef.input);
});

test("rejects a mismatched artifact digest and a result for another source", async () => {
  const badDigest = setup({ digestOverride: `sha256:${"0".repeat(64)}` });
  await expect(runPackageWorkflow(badDigest.input)).rejects.toThrow("digest does not match");
  const wrongResult = setup({ resultSourceCommit: "e".repeat(40) });
  await expect(runPackageWorkflow(wrongResult.input)).rejects.toThrow("result source commit");
  const wrongBuilder = setup({
    resultBuilderOverride: `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"0".repeat(64)}`,
  });
  await expect(runPackageWorkflow(wrongBuilder.input)).rejects.toThrow("result builder image");
});
