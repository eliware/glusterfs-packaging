import { test, expect, jest } from "@jest/globals";
import preparePackageWorkflow from "../../../src/conductor/package/prepare-workflow.mjs";

const requestId = "11111111-1111-4111-8111-111111111111";
const workflowRevision = "a".repeat(40);
const conductorRevision = "b".repeat(40);
const builderImage = `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"c".repeat(64)}`;
const lane = {
  id: "epel10-stable",
  channel: "stable",
  sourceRef: "v11.2",
  sourceCommit: "d".repeat(40),
  version: "11.2",
  packageVersion: "11.2-1",
  distribution: "epel10",
  suite: "",
};
const fields = { candidate_dir: "/work/run-1/epel10-stable", conductor_run_id: "run-1" };
const makeInput = (overrides = {}) => ({
  actions: {
    resolveWorkflowRevision: jest.fn(async () => workflowRevision),
    dispatch: jest.fn(async () => {}),
  },
  workflow: "rpm-package-build.yml",
  workflowRef: "main",
  inputs: { source_commit: lane.sourceCommit },
  lane,
  builderImage,
  fields,
  conductorRevision,
  randomUUID: () => requestId,
  recordPendingWorkflow: jest.fn(async () => {}),
  clearPendingWorkflow: jest.fn(async () => {}),
  ...overrides,
});
const pending = () => ({
  status: "package-workflow-pending",
  workflow_request_id: requestId,
  workflow_file: "rpm-package-build.yml",
  workflow_revision: workflowRevision,
  conductor_revision: conductorRevision,
  builder_image: builderImage,
  lane_id: lane.id,
  channel: lane.channel,
  source_ref: lane.sourceRef,
  source_commit: lane.sourceCommit,
  gluster_version: lane.version,
  package_version: lane.packageVersion,
  distribution: lane.distribution,
  suite: lane.suite,
  candidate_run_id: fields.conductor_run_id,
  candidate_dir: fields.candidate_dir,
});

test("records the request before dispatching the protected workflow", async () => {
  const input = makeInput();
  await expect(preparePackageWorkflow(input)).resolves.toEqual({ requestId, workflowRevision });
  expect(input.recordPendingWorkflow.mock.invocationCallOrder[0]).toBeLessThan(
    input.actions.dispatch.mock.invocationCallOrder[0],
  );
  expect(input.actions.dispatch).toHaveBeenCalledWith(
    expect.objectContaining({
      workflow: "rpm-package-build.yml",
      ref: "main",
      inputs: expect.objectContaining({
        request_id: requestId,
        workflow_revision: workflowRevision,
      }),
    }),
  );
  expect(input.recordPendingWorkflow).toHaveBeenCalledWith(
    expect.objectContaining({ builderImage, candidateDir: fields.candidate_dir }),
  );
});

test("reuses the exact pending request without dispatching it again", async () => {
  const input = makeInput({ pendingWorkflow: pending() });
  await expect(preparePackageWorkflow(input)).resolves.toEqual({ requestId, workflowRevision });
  expect(input.actions.resolveWorkflowRevision).not.toHaveBeenCalled();
  expect(input.actions.dispatch).not.toHaveBeenCalled();
  expect(input.recordPendingWorkflow).not.toHaveBeenCalled();
});

test("clears the checkpoint when GitHub rejects dispatch", async () => {
  const rejected = Object.assign(new Error("unprocessable"), {
    status: 422,
    definitivelyRejected: true,
  });
  const input = makeInput({
    actions: {
      resolveWorkflowRevision: jest.fn(async () => workflowRevision),
      dispatch: jest.fn(async () => {
        throw rejected;
      }),
    },
    clearPendingWorkflow: jest.fn(async () => {}),
  });
  await expect(preparePackageWorkflow(input)).rejects.toBe(rejected);
  expect(input.clearPendingWorkflow).toHaveBeenCalledTimes(1);
});

test("keeps the checkpoint when dispatch outcome is unknown", async () => {
  const input = makeInput({
    actions: {
      resolveWorkflowRevision: jest.fn(async () => workflowRevision),
      dispatch: jest.fn(async () => {
        throw new Error("connection reset");
      }),
    },
    clearPendingWorkflow: jest.fn(async () => {}),
  });
  await expect(preparePackageWorkflow(input)).rejects.toThrow("connection reset");
  expect(input.clearPendingWorkflow).not.toHaveBeenCalled();
});

test("keeps the checkpoint when an HTTP error does not prove rejection", async () => {
  const input = makeInput({
    actions: {
      resolveWorkflowRevision: jest.fn(async () => workflowRevision),
      dispatch: jest.fn(async () => {
        throw Object.assign(new Error("gateway failure"), { status: 403 });
      }),
    },
    clearPendingWorkflow: jest.fn(async () => {}),
  });
  await expect(preparePackageWorkflow(input)).rejects.toThrow("gateway failure");
  expect(input.clearPendingWorkflow).not.toHaveBeenCalled();
});

test("rejects incompatible pending requests and malformed identities", async () => {
  const mismatched = makeInput({
    pendingWorkflow: { ...pending(), source_commit: "e".repeat(40) },
  });
  await expect(preparePackageWorkflow(mismatched)).rejects.toThrow("does not match");

  const badRevision = makeInput({ pendingWorkflow: { ...pending(), workflow_revision: "bad" } });
  await expect(preparePackageWorkflow(badRevision)).rejects.toThrow("invalid workflow revision");
  const emptyRevision = makeInput({ pendingWorkflow: { ...pending(), workflow_revision: "" } });
  await expect(preparePackageWorkflow(emptyRevision)).rejects.toThrow("invalid workflow revision");

  const badRequestId = makeInput({
    pendingWorkflow: { ...pending(), workflow_request_id: "request-1" },
  });
  await expect(preparePackageWorkflow(badRequestId)).rejects.toThrow("invalid request ID");
  const malformedRequestId = makeInput({
    pendingWorkflow: {
      ...pending(),
      workflow_request_id: "111111111111111111111111111111111111",
    },
  });
  await expect(preparePackageWorkflow(malformedRequestId)).rejects.toThrow("invalid request ID");
  const emptyRequestId = makeInput({ pendingWorkflow: { ...pending(), workflow_request_id: "" } });
  await expect(preparePackageWorkflow(emptyRequestId)).rejects.toThrow("invalid request ID");

  const badCreatedId = makeInput({ randomUUID: () => "request-1" });
  await expect(preparePackageWorkflow(badCreatedId)).rejects.toThrow("must be a UUID");
});
