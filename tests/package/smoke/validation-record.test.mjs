import { expect, test } from "@jest/globals";
import createPackageSmokeValidationRecord from "../../../src/package/smoke/validation-record.mjs";

test("adds the current metadata version to a smoke validation record", () => {
  expect(createPackageSmokeValidationRecord({ run_id: "run-1" })).toEqual({
    run_id: "run-1",
    metadata_version: expect.any(String),
  });
});

test("rejects a legacy metadata version field", () => {
  expect(() => createPackageSmokeValidationRecord({ meta_version: "1.0.0" })).toThrow(
    "metadata document uses legacy meta_version",
  );
});
