import { expect, jest, test } from "@jest/globals";
import createMetadataCheck from "../../../src/conductor/final-validation/metadata.mjs";

test("collects missing run IDs and read errors", async () => {
  const failures = [];
  const read = jest
    .fn()
    .mockResolvedValueOnce({ record: {} })
    .mockRejectedValueOnce(new Error("bad"));
  const check = createMetadataCheck(read, failures);
  await expect(check("a", "first", ["record"])).resolves.toEqual({ record: {} });
  await expect(check("b", "second", [])).resolves.toBeNull();
  expect(failures).toEqual(["first: missing run_id", "second: bad"]);
});
