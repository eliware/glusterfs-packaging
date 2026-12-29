import { test, expect } from "@jest/globals";
import validateSmokeJobInput from "../../../../src/conductor/kubernetes/smoke/input-validation.mjs";

const input = () => ({
  requestId: "1234567890124",
  attempt: 1,
  candidateRelative: "run-1/candidate",
  resultRelative: "run-1/result",
  workspacePvcSubPath: "staging/workspaces",
  resultPvcSubPath: "staging/results",
  image: `ghcr.io/eliware/builder@sha256:${"c".repeat(64)}`,
  fuseDeviceName: "devices.example.org/fuse",
  nodeSelector: { "eliware.org/pool": "disposable-smoke" },
});

test("accepts valid isolated smoke job input", () => {
  expect(() => validateSmokeJobInput(input())).not.toThrow();
});

test("requires a positive integer attempt", () => {
  expect(() => validateSmokeJobInput({ ...input(), attempt: undefined })).toThrow(
    "attempt must be a positive integer",
  );
  expect(() => validateSmokeJobInput({ ...input(), attempt: 0 })).toThrow(
    "attempt must be a positive integer",
  );
});

test("rejects unsafe paths, request IDs, image references, and node selectors", () => {
  for (const candidateRelative of [
    "../candidate",
    "candidate/../escape",
    "candidate/./file",
    "candidate\\escape",
    "/absolute",
  ])
    expect(() => validateSmokeJobInput({ ...input(), candidateRelative })).toThrow(
      "safe relative path",
    );
  expect(() => validateSmokeJobInput({ ...input(), resultPvcSubPath: "../escape" })).toThrow(
    "safe relative path",
  );
  expect(() => validateSmokeJobInput({ ...input(), requestId: "bad" })).toThrow("decimal string");
  expect(() =>
    validateSmokeJobInput({ ...input(), requestId: "12345678-1234-4234-8234-123456789abc" }),
  ).toThrow("decimal string");
  expect(() =>
    validateSmokeJobInput({ ...input(), requestId: "11111111111111111111111111111111111x" }),
  ).toThrow("decimal string");
  expect(() => validateSmokeJobInput({ ...input(), requestId: undefined })).toThrow(
    "decimal string",
  );
  expect(() =>
    validateSmokeJobInput({
      ...input(),
      resultPvcSubPath: "staging/workspaces",
      resultRelative: "run-1/candidate",
    }),
  ).toThrow("must not overlap");
  expect(() => validateSmokeJobInput({ ...input(), fuseDeviceName: "fuse" })).toThrow(
    "domain/resource",
  );
  expect(() => validateSmokeJobInput({ ...input(), fuseDeviceName: undefined })).toThrow(
    "domain/resource",
  );
  expect(() =>
    validateSmokeJobInput({ ...input(), image: "ghcr.io/eliware/builder:latest" }),
  ).toThrow("immutable SHA256");
  expect(() => validateSmokeJobInput({ ...input(), nodeSelector: {} })).toThrow(
    "disposable worker",
  );
  expect(() => validateSmokeJobInput({ ...input(), nodeSelector: undefined })).toThrow(
    "disposable worker",
  );
});
