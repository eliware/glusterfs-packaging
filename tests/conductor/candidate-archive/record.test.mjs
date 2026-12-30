import { expect, test } from "@jest/globals";
import readCentralRecord from "../../../src/conductor/candidate-archive/record.mjs";

test("rejects invalid central directory records", () => {
  expect(() => readCentralRecord(Buffer.alloc(64), 0, 64)).toThrow("invalid ZIP entry");
});

test("rejects a directory entry marked as a regular file", () => {
  const bytes = Buffer.alloc(64);
  bytes.writeUInt32LE(0x02014b50, 0);
  bytes.writeUInt16LE(1, 28);
  bytes.writeUInt32LE((0o100644 << 16) >>> 0, 38);
  bytes[46] = 47;
  expect(() => readCentralRecord(bytes, 0, 47)).toThrow("link or special file");
});
