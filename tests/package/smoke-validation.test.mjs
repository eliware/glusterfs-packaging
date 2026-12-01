import { expect, jest, test } from "@jest/globals";
import writePackageSmokeValidation from "../../src/package/smoke-validation.mjs";

test("adds the metadata version and writes a formatted validation record", async () => {
  const write = jest.fn(async () => {});
  const record = { run_id: "run-1", distributions: [] };
  const validation = await writePackageSmokeValidation({
    record,
    resultFile: "/results/validation.json",
    write,
  });
  expect(validation).toEqual({ ...record, metadata_version: expect.any(String) });
  expect(write).toHaveBeenCalledWith(
    "/results/validation.json",
    `${JSON.stringify(validation, null, 2)}\n`,
  );
});

test("returns the validation record without writing when no result path exists", async () => {
  const write = jest.fn(async () => {});
  const record = { run_id: "run-2", distributions: [] };
  const validation = await writePackageSmokeValidation({ record, resultFile: "", write });
  expect(validation).toEqual({ ...record, metadata_version: expect.any(String) });
  expect(write).not.toHaveBeenCalled();
});

test("rejects a record with an unsupported metadata version", async () => {
  await expect(
    writePackageSmokeValidation({ record: { metadata_version: "0.0.1" }, resultFile: "" }),
  ).rejects.toThrow("metadata version 0.0.1 is unsupported");
});
