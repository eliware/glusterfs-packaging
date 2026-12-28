import { expect, jest, test } from "@jest/globals";
import preparePackageCandidate from "../../../src/publish/package-candidate/validation.mjs";

test("validates candidate data and prepares provenance arguments", async () => {
  const assertRecord = jest.fn();
  const markVerified = jest.fn((record) => ({ ...record, verified: true }));
  const write = jest.fn(async () => {});
  const has = jest.fn(async (file) => file.endsWith("validation.json"));
  const read = jest.fn(async (file) =>
    file.endsWith(".provenance-record.json")
      ? JSON.stringify({ candidate: "candidate-1" })
      : JSON.stringify({ checks: {}, distributions: [] }),
  );
  const result = await preparePackageCandidate({
    candidateRoot: "/candidate",
    packageRoot: "/candidate/rpm",
    packageFormat: "rpm",
    result: { version: "27.0.0" },
    root: "/repo",
    has,
    read,
    write,
    assertRecord,
    markVerified,
  });
  expect(result.validationFile).toBe("/candidate/validation.json");
  expect(result.provenanceArgs[0]).toBe("node");
  expect(result.provenanceArgs[1][0]).toContain("write-package-provenance.mjs");
  expect(assertRecord).toHaveBeenCalled();
  expect(write).toHaveBeenCalledWith(
    "/candidate/validation.json",
    expect.stringContaining("verified"),
  );
});
