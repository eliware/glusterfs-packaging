import { test, expect } from "@jest/globals";
import createSmokeJobIdentity from "../../../../../src/conductor/kubernetes/smoke/job/identity.mjs";

const input = {
  runId: "12345",
  lane: { id: "epel10-stable", sourceCommit: "a".repeat(40) },
  stage: "smoke-1",
  requestId: "1234567890124",
  attempt: 2,
  candidateDigest: `sha256:${"b".repeat(64)}`,
};

test("creates a stable job name and matches its complete candidate identity", () => {
  const identity = createSmokeJobIdentity(input);
  expect(identity.name).toMatch(/^gluster-smoke-12345-epel10-stable-smoke-1-1234-[a-f0-9]{16}$/);
  expect(identity.name.length).toBeLessThanOrEqual(63);
  expect(createSmokeJobIdentity(input).name).toBe(identity.name);
  expect(
    identity.matches({
      metadata: {
        labels: {
          "glusterfs.eliware.org/request-id": input.requestId,
          "glusterfs.eliware.org/lane": input.lane.id,
          "glusterfs.eliware.org/stage": input.stage,
          "glusterfs.eliware.org/attempt": String(input.attempt),
          "glusterfs.eliware.org/distribution": input.lane.id,
        },
        annotations: {
          "glusterfs.eliware.org/candidate-digest": input.candidateDigest,
          "glusterfs.eliware.org/source-commit": input.lane.sourceCommit,
          "glusterfs.eliware.org/run-id": input.runId,
          "glusterfs.eliware.org/request-id": input.requestId,
          "glusterfs.eliware.org/lane": input.lane.id,
          "glusterfs.eliware.org/stage": input.stage,
          "glusterfs.eliware.org/attempt": String(input.attempt),
          "glusterfs.eliware.org/distribution": input.lane.id,
          "glusterfs.eliware.org/identity-key": identity.key,
        },
      },
    }),
  ).toBe(true);
});

test("keeps distinct requests unique when long names need truncation", () => {
  const first = createSmokeJobIdentity({
    ...input,
    runId: "7".repeat(80),
    requestId: "1234567890124",
    attempt: 1,
  });
  const second = createSmokeJobIdentity({
    ...input,
    runId: "7".repeat(80),
    requestId: "1234567890125",
    attempt: 1,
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
          "glusterfs.eliware.org/attempt": String(input.attempt),
          "glusterfs.eliware.org/distribution": input.lane.id,
        },
        annotations: {
          "glusterfs.eliware.org/candidate-digest": `sha256:${"c".repeat(64)}`,
          "glusterfs.eliware.org/source-commit": input.lane.sourceCommit,
          "glusterfs.eliware.org/run-id": input.runId,
          "glusterfs.eliware.org/identity-key": identity.key,
        },
      },
    }),
  ).toBe(false);
});

test.each([
  [{ runId: undefined }, "complete"],
  [{ runId: "run-1" }, "decimal string"],
  [{ lane: { sourceCommit: "a".repeat(40) } }, "complete"],
  [{ requestId: undefined }, "complete"],
  [{ stage: undefined }, "complete"],
  [{ lane: { id: input.lane.id } }, "complete"],
  [{ attempt: 0 }, "positive integer"],
  [{ candidateDigest: undefined }, "SHA256"],
  [{ candidateDigest: "sha256:invalid" }, "SHA256"],
  [{ runId: "../escape" }, "decimal string"],
  [{ requestId: "bad" }, "decimal string"],
  [{ requestId: "12345678-1234-1234-1234-123456789abc" }, "decimal string"],
  [{ lane: { ...input.lane, sourceCommit: "short" } }, "full commit SHA"],
])("rejects incomplete smoke identity %j", (changes, message) => {
  expect(() => createSmokeJobIdentity({ ...input, ...changes })).toThrow(message);
});

test.each([
  ["request-id", "different"],
  ["lane", "different"],
  ["stage", "different"],
  ["attempt", "3"],
  ["distribution", "different"],
])("rejects a Job with a different %s label", (field, value) => {
  const identity = createSmokeJobIdentity(input);
  const labels = {
    "glusterfs.eliware.org/request-id": input.requestId,
    "glusterfs.eliware.org/lane": input.lane.id,
    "glusterfs.eliware.org/stage": input.stage,
    "glusterfs.eliware.org/attempt": String(input.attempt),
    "glusterfs.eliware.org/distribution": input.lane.id,
  };
  const annotations = {
    "glusterfs.eliware.org/candidate-digest": input.candidateDigest,
    "glusterfs.eliware.org/source-commit": input.lane.sourceCommit,
    "glusterfs.eliware.org/run-id": input.runId,
    "glusterfs.eliware.org/request-id": input.requestId,
    "glusterfs.eliware.org/lane": input.lane.id,
    "glusterfs.eliware.org/stage": input.stage,
    "glusterfs.eliware.org/attempt": String(input.attempt),
    "glusterfs.eliware.org/distribution": input.lane.id,
    "glusterfs.eliware.org/identity-key": identity.key,
  };
  labels[`glusterfs.eliware.org/${field}`] = value;
  expect(identity.matches({ metadata: { labels, annotations } })).toBe(false);
});

test.each([
  ["candidate-digest", "different"],
  ["source-commit", "different"],
  ["run-id", "different"],
  ["request-id", "different"],
  ["lane", "different"],
  ["stage", "different"],
  ["attempt", "different"],
  ["distribution", "different"],
  ["identity-key", "different"],
])("rejects a Job with a different %s annotation", (field, value) => {
  const identity = createSmokeJobIdentity(input);
  const labels = {
    "glusterfs.eliware.org/request-id": input.requestId,
    "glusterfs.eliware.org/lane": input.lane.id,
    "glusterfs.eliware.org/stage": input.stage,
    "glusterfs.eliware.org/attempt": String(input.attempt),
    "glusterfs.eliware.org/distribution": input.lane.id,
  };
  const annotations = {
    "glusterfs.eliware.org/candidate-digest": input.candidateDigest,
    "glusterfs.eliware.org/source-commit": input.lane.sourceCommit,
    "glusterfs.eliware.org/run-id": input.runId,
    "glusterfs.eliware.org/request-id": input.requestId,
    "glusterfs.eliware.org/lane": input.lane.id,
    "glusterfs.eliware.org/stage": input.stage,
    "glusterfs.eliware.org/attempt": String(input.attempt),
    "glusterfs.eliware.org/distribution": input.lane.id,
    "glusterfs.eliware.org/identity-key": identity.key,
  };
  annotations[`glusterfs.eliware.org/${field}`] = value;
  expect(identity.matches({ metadata: { labels, annotations } })).toBe(false);
});
