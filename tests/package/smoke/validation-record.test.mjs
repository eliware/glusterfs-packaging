import { expect, test } from "@jest/globals";
import createPackageSmokeValidationRecord from "../../../src/package/smoke/validation-record.mjs";

test("adds the current metadata version to a smoke validation record", () => {
  expect(createPackageSmokeValidationRecord({ run_id: "run-1" })).toEqual({
    run_id: "run-1",
    metadata_version: expect.any(String),
  });
});

test("rejects a record with an unsupported metadata version", () => {
  expect(() => createPackageSmokeValidationRecord({ metadata_version: "0.0.1" })).toThrow(
    "metadata version 0.0.1 is unsupported",
  );
});
