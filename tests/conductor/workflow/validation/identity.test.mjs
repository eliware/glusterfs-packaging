import { expect, test } from "@jest/globals";
import validateWorkflowIdentity from "../../../../src/conductor/workflow/validation/identity.mjs";

const environment = {
  WORKFLOW_SOURCE_ROOT: "/source",
  WORKFLOW_OUTPUT_DIR: "/output",
  GITHUB_SHA: "a".repeat(40),
  CONDUCTOR_REVISION: "c".repeat(40),
  REQUEST_ID: "12345678-1234-4234-8234-123456789abc",
  GITHUB_RUN_ID: "42",
  GITHUB_RUN_ATTEMPT: "2",
};

test("validates workflow paths and identity values", () => {
  expect(validateWorkflowIdentity(environment)).toMatchObject({
    sourceRoot: "/source",
    outputRoot: "/output",
    attempt: 2,
    requestId: environment.REQUEST_ID,
  });
});

test("rejects malformed attempt and revisions", () => {
  expect(() => validateWorkflowIdentity({ ...environment, GITHUB_RUN_ATTEMPT: "0" })).toThrow(
    "positive integer",
  );
  expect(() => validateWorkflowIdentity({ ...environment, GITHUB_SHA: "short" })).toThrow(
    "full commit SHAs",
  );
  expect(() => validateWorkflowIdentity({ ...environment, REQUEST_ID: "bad" })).toThrow(
    "REQUEST_ID must be a UUID",
  );
});

test("requires each workflow identity value", () => {
  for (const name of Object.keys(environment))
    expect(() => validateWorkflowIdentity({ ...environment, [name]: "" })).toThrow(
      `${name} is required`,
    );
});
