import { deflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";
import { test, expect } from "@jest/globals";
import readZipEntry from "../../../src/conductor/candidate-archive/entry-reader.mjs";

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit += 1) value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
  }
  return (value ^ 0xffffffff) >>> 0;
}

function entry(text, method = 0, checksum = null) {
  const data = Buffer.from(text);
  return {
    name: "file",
    method,
    checksum: checksum ?? crc32(data),
    compressed: method === 8 ? deflateRawSync(data) : data,
    uncompressedSize: data.length,
    remainingBytes: 100,
  };
}

test("decodes stored and deflated content and hashes it", () => {
  for (const method of [0, 8]) {
    const result = readZipEntry(entry("package payload", method));
    expect(result.data.toString()).toBe("package payload");
    expect(result.sha256).toBe(createHash("sha256").update("package payload").digest("hex"));
  }
});

test("rejects corrupt content, wrong sizes, and unsupported compression", () => {
  const corrupt = entry("payload", 0, crc32(Buffer.from("different")));
  expect(() => readZipEntry(corrupt)).toThrow("entry is corrupt: file");
  expect(() => readZipEntry({ ...entry("payload"), uncompressedSize: 99 })).toThrow(
    "entry is corrupt: file",
  );
  expect(() => readZipEntry({ ...entry("payload"), method: 12 })).toThrow(
    "unsupported compression method",
  );
});
