import { expect, test } from "@jest/globals";
import readZipEntryRecord from "../../../src/conductor/candidate-archive/entry.mjs";

test("rejects invalid central directory records", () => {
  expect(() => readZipEntryRecord(Buffer.alloc(64), 0, 64, 64)).toThrow("invalid ZIP entry");
});
