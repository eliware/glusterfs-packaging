import { expect, test } from "@jest/globals";
import createSmokeIdentity from "../../../../src/conductor/kubernetes/lifecycle/identity.mjs";

const environment = {
  CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
  CONDUCTOR_SMOKE_ATTEMPT: "2",
  CONDUCTOR_SMOKE_STAGE: "smoke-3",
  CONDUCTOR_SMOKE_LANE: "rpm-stable",
  CONDUCTOR_SMOKE_DISTRIBUTION: "centos-stream-10",
  CONDUCTOR_SOURCE_REVISION: "a".repeat(40),
};

test("creates a complete identity for the requested Smoke-3 target", () => {
  expect(createSmokeIdentity({ environment, target: "centos-stream-10" })).toEqual({
    requestId: "1234567890124",
    attempt: 2,
    stage: "smoke-3",
    laneId: "rpm-stable",
    sourceCommit: "a".repeat(40),
    target: "centos-stream-10",
  });
});

test.each([
  ["CONDUCTOR_SMOKE_REQUEST_ID", "", "decimal request ID"],
  ["CONDUCTOR_SMOKE_REQUEST_ID", "not-decimal", "decimal request ID"],
  ["CONDUCTOR_SMOKE_ATTEMPT", "invalid", "complete smoke identity"],
  ["CONDUCTOR_SMOKE_ATTEMPT", "0", "complete smoke identity"],
  ["CONDUCTOR_SMOKE_STAGE", "", "complete smoke identity"],
  ["CONDUCTOR_SMOKE_LANE", "", "complete smoke identity"],
  ["CONDUCTOR_SOURCE_REVISION", "", "complete smoke identity"],
])("rejects an incomplete smoke identity when %s is %s", (name, value, message) => {
  expect(() =>
    createSmokeIdentity({
      environment: { ...environment, [name]: value },
      target: "centos-stream-10",
    }),
  ).toThrow(message);
});

test.each([undefined, "ubuntu-noble"])("rejects a missing or conflicting target %s", (target) => {
  expect(() => createSmokeIdentity({ environment, target })).toThrow(
    "Smoke-3 target distribution is missing or conflicting",
  );
});
