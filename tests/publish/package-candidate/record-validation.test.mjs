import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import updateCandidateValidation from "../../../src/publish/package-candidate/record-validation.mjs";

test("updates validation and provenance together", async () => {
  const input = {
    validationFile: "validation",
    candidateRoot: "/candidate",
    packageFormat: "rpm",
    result: { validation: {} },
    has: async () => true,
    read: async (file) => (file === "validation" ? '{"status":"passed"}' : '{"candidate":"p1"}'),
    write: jest.fn(),
    assertRecord: jest.fn(),
    markVerified: () => ({ verified: true }),
  };
  await updateCandidateValidation(input);
  expect(input.result.validation).toEqual({ verified: true });
  expect(input.write).toHaveBeenCalledWith(
    path.join("/candidate", ".provenance-record.json"),
    expect.stringContaining('"candidate": "p1"'),
  );
  expect(input.assertRecord).toHaveBeenCalledWith(
    { status: "passed" },
    { coreField: "package_core", label: "rpm package" },
  );
});

test("leaves candidates without validation untouched", async () => {
  const write = jest.fn();
  await updateCandidateValidation({ has: async () => false, write });
  expect(write).not.toHaveBeenCalled();
});
