import { test, expect } from "@jest/globals";
import validateSmokeJobInput from "../../../../src/conductor/kubernetes/smoke/input-validation.mjs";

const input = () => ({
  requestId: "12345678-1234-1234-1234-123456789abc",
  candidateRelative: "run-1/candidate",
  resultRelative: "run-1/result",
  workspacePvcSubPath: "staging/workspaces",
  resultPvcSubPath: "staging/results",
  image: `ghcr.io/eliware/builder@sha256:${"c".repeat(64)}`,
  nodeSelector: { "eliware.org/pool": "disposable-smoke" },
});

test("accepts valid isolated smoke job input", () => {
  expect(() => validateSmokeJobInput(input())).not.toThrow();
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
  expect(() => validateSmokeJobInput({ ...input(), requestId: "bad" })).toThrow("UUID");
  expect(() =>
    validateSmokeJobInput({ ...input(), requestId: "111111111111111111111111111111111111" }),
  ).toThrow("UUID");
  expect(() => validateSmokeJobInput({ ...input(), requestId: undefined })).toThrow("UUID");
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
