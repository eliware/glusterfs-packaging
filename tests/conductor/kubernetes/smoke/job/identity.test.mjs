import { test, expect } from "@jest/globals";
import createSmokeJobIdentity from "../../../../../src/conductor/kubernetes/smoke/job/identity.mjs";

const input = {
  runId: "run-1",
  lane: { id: "epel10-stable", sourceCommit: "a".repeat(40) },
  stage: "smoke-1",
  requestId: "12345678-1234-1234-1234-123456789abc",
  candidateDigest: `sha256:${"b".repeat(64)}`,
};

test("creates a stable job name and matches its complete candidate identity", () => {
  const identity = createSmokeJobIdentity(input);
  expect(identity.name).toMatch(
    /^gluster-smoke-run-1-epel10-stable-smoke-1-12345678-1-[a-f0-9]{10}$/,
  );
  expect(identity.name.length).toBeLessThanOrEqual(63);
  expect(createSmokeJobIdentity(input).name).toBe(identity.name);
  expect(
    identity.matches({
      metadata: {
        labels: {
          "glusterfs.eliware.org/request-id": input.requestId,
          "glusterfs.eliware.org/lane": input.lane.id,
          "glusterfs.eliware.org/stage": input.stage,
        },
        annotations: {
          "glusterfs.eliware.org/candidate-digest": input.candidateDigest,
          "glusterfs.eliware.org/source-commit": input.lane.sourceCommit,
          "glusterfs.eliware.org/run-id": input.runId,
        },
      },
    }),
  ).toBe(true);
});

test("keeps distinct requests unique when long names need truncation", () => {
  const first = createSmokeJobIdentity({
    ...input,
    runId: "r".repeat(80),
    requestId: "12345678-1234-1234-1234-123456789abc",
  });
  const second = createSmokeJobIdentity({
    ...input,
    runId: "r".repeat(80),
    requestId: "12345678-1234-1234-1234-123456789abd",
  });
  expect(first.name).not.toBe(second.name);
  expect(first.name.length).toBe(63);
  expect(second.name.length).toBe(63);
});

test("rejects jobs with mismatched candidate metadata", () => {
  const identity = createSmokeJobIdentity(input);
  expect(identity.matches({})).toBe(false);
  expect(identity.matches({ metadata: { labels: {} } })).toBe(false);
  expect(identity.matches({ metadata: { labels: {}, annotations: {} } })).toBe(false);
  expect(
    identity.matches({
      metadata: {
        labels: {
          "glusterfs.eliware.org/request-id": input.requestId,
          "glusterfs.eliware.org/lane": input.lane.id,
          "glusterfs.eliware.org/stage": input.stage,
        },
        annotations: {
          "glusterfs.eliware.org/candidate-digest": `sha256:${"c".repeat(64)}`,
          "glusterfs.eliware.org/source-commit": input.lane.sourceCommit,
          "glusterfs.eliware.org/run-id": input.runId,
        },
      },
    }),
  ).toBe(false);
});
