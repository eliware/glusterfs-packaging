import { expect, test } from "@jest/globals";
import readEntry from "../../../src/conductor/candidate-archive/entry.mjs";
test("skips the local header only for directories", () => {
  const bytes = Buffer.alloc(47);
  bytes.writeUInt32LE(0x02014b50, 0);
  bytes.writeUInt16LE(1, 28);
  bytes[46] = 47;
  expect(readEntry(bytes, 0, 47, 0)).toEqual({ name: "/", directory: true, nextOffset: 47 });
  bytes[46] = 97;
  expect(() => readEntry(bytes, 0, 47, 0)).toThrow("local ZIP entry");
});
