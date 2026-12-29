import { expect, test } from "@jest/globals";
import readZipEntryRecord from "../../../src/conductor/candidate-archive/entry.mjs";

test("rejects invalid central directory records", () => {
  expect(() => readZipEntryRecord(Buffer.alloc(64), 0, 64, 64)).toThrow("invalid ZIP entry");
});

test("rejects a directory entry marked as a regular file", () => {
  const bytes = Buffer.alloc(64);
  bytes.writeUInt32LE(0x02014b50, 0);
  bytes.writeUInt16LE(1, 28);
  bytes.writeUInt32LE((0o100644 << 16) >>> 0, 38);
  bytes[46] = 47;
  expect(() => readZipEntryRecord(bytes, 0, 47, 0)).toThrow("link or special file");
});
