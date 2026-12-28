import { expect, test } from "@jest/globals";
import readLocalZipEntry from "../../../src/conductor/candidate-archive/local-entry.mjs";

test("checks the local header name and compressed payload bounds", () => {
  const bytes = Buffer.alloc(40);
  bytes.writeUInt32LE(0x04034b50, 0);
  bytes.writeUInt16LE(3, 26);
  bytes.write("pkg", 30);
  expect(
    readLocalZipEntry(bytes, {
      centralName: Buffer.from("pkg"),
      localOffset: 0,
      compressedSize: 7,
      localBoundary: 40,
    }),
  ).toEqual({ dataOffset: 33, dataEnd: 40 });
});

test("rejects a mismatched local name and a payload past its boundary", () => {
  const bytes = Buffer.alloc(40);
  bytes.writeUInt32LE(0x04034b50, 0);
  bytes.writeUInt16LE(1, 26);
  bytes.write("a", 30);
  const input = {
    centralName: Buffer.from("b"),
    localOffset: 0,
    compressedSize: 2,
    localBoundary: 40,
  };
  expect(() => readLocalZipEntry(bytes, input)).toThrow("names do not match");
  expect(() =>
    readLocalZipEntry(bytes, { ...input, centralName: Buffer.from("a"), localBoundary: 32 }),
  ).toThrow("local data boundary");
});
