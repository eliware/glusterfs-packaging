import { test, expect, jest } from "@jest/globals";
import createPackageWorkflowCheckpoints from "../../../src/conductor/package/workflow-checkpoints.mjs";

const lane = {
  id: "debian-stable",
  channel: "stable",
  sourceRef: "main",
  sourceCommit: "a".repeat(40),
  version: "11.2",
  packageVersion: "11.2-1",
  distribution: "debian",
  suite: "bookworm",
};
const pending = {
  conductorRunId: "run-1",
  requestId: "123456789",
  attempt: 1,
  conductorRevision: "c".repeat(40),
  builderImage: `ghcr.io/eliware/glusterfs-debian-bookworm-package-builder@sha256:${"d".repeat(64)}`,
  fields: { conductor_run_id: "run-1", candidate_dir: "/work/run-1/debian-stable" },
  candidateDir: "/work/run-1/debian-stable",
};

test("records pending direct build identity before work starts", async () => {
  const stageCheckpoints = new Map([[lane.id, { images: ["existing"] }]]);
  const save = jest.fn(async (_lane, checkpoint) => stageCheckpoints.set(lane.id, checkpoint));
  const callbacks = createPackageWorkflowCheckpoints({ lane, stageCheckpoints, save });
  await callbacks.recordPendingBuild(pending);
  expect(save).toHaveBeenCalledWith(
    lane,
    expect.objectContaining({
      images: ["existing"],
      package_candidate: {
        status: "package-build-pending",
        source_commit: lane.sourceCommit,
        candidate_run_id: "run-1",
        request_id: "123456789",
        attempt: 1,
        conductor_revision: "c".repeat(40),
        builder_image: pending.builderImage,
        lane_id: lane.id,
        channel: lane.channel,
        source_ref: lane.sourceRef,
        candidate_dir: "/work/run-1/debian-stable",
        gluster_version: lane.version,
        package_version: lane.packageVersion,
        distribution: lane.distribution,
        suite: lane.suite,
      },
    }),
  );
});

test("records Smoke-1 evidence and falls back to the previous checkpoint", async () => {
  const previous = { checkpoints: { [lane.id]: { package_candidate: { status: "old" } } } };
  const stageCheckpoints = new Map();
  const save = jest.fn(async (_lane, checkpoint) => stageCheckpoints.set(lane.id, checkpoint));
  const callbacks = createPackageWorkflowCheckpoints({ lane, stageCheckpoints, previous, save });
  await callbacks.recordSmokePassed({
    ...pending,
    result: { source_commit: lane.sourceCommit },
    validation: { run_id: "run-1" },
  });
  expect(stageCheckpoints.get(lane.id)).toMatchObject({
    package_candidate: {
      status: "smoke1-passed",
      candidate_run_id: "run-1",
      validation: { run_id: "run-1" },
      build: { source_commit: lane.sourceCommit },
      smoke2: [],
    },
  });
});

test("uses an empty checkpoint when no stage or previous checkpoint exists", async () => {
  const save = jest.fn(async () => {});
  const callbacks = createPackageWorkflowCheckpoints({ lane, stageCheckpoints: new Map(), save });
  await callbacks.recordPendingBuild(pending);
  expect(save).toHaveBeenCalledWith(
    lane,
    expect.objectContaining({ package_candidate: expect.any(Object) }),
  );
  expect(save.mock.calls[0][1]).not.toHaveProperty("checkpoints");
});

test("clears a rejected workflow checkpoint and preserves other checkpoint data", async () => {
  const stageCheckpoints = new Map([
    [lane.id, { images: ["existing"], package_candidate: pending }],
  ]);
  const save = jest.fn(async (_lane, checkpoint) => stageCheckpoints.set(lane.id, checkpoint));
  const callbacks = createPackageWorkflowCheckpoints({ lane, stageCheckpoints, save });
  await callbacks.clearPendingWorkflow();
  expect(stageCheckpoints.get(lane.id)).toEqual({ images: ["existing"] });
});

test("writes an empty package suite when a lane has no suite", async () => {
  const rpmLane = { ...lane, id: "epel10-stable", format: "rpm", suite: "" };
  const save = jest.fn(async () => {});
  const callbacks = createPackageWorkflowCheckpoints({
    lane: rpmLane,
    stageCheckpoints: new Map(),
    save,
  });
  await callbacks.recordPendingBuild(pending);
  expect(save.mock.calls[0][1].package_candidate.suite).toBe("");
});

test("preserves a different request and pending publication", async () => {
  const stageCheckpoints = new Map();
  const save = jest.fn(async (_, value) => stageCheckpoints.set(lane.id, value));
  const callbacks = createPackageWorkflowCheckpoints({ lane, stageCheckpoints, save });
  await callbacks.recordFailedBuild(pending);
  await callbacks.recordPendingBuild(pending);
  await callbacks.recordFailedBuild({ ...pending, attempt: 2 });
  stageCheckpoints.get(lane.id).pending_publication = {};
  await callbacks.recordFailedBuild(pending);
  expect(save).toHaveBeenCalledTimes(1);
});
