import { deflateRawSync } from "node:zlib";
import { test, expect } from "@jest/globals";
import readZipEntries from "../../../src/conductor/candidate-archive/reader.mjs";

function checksum(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit += 1) value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
  }
  return (value ^ 0xffffffff) >>> 0;
}

function makeZip(files, { method = 0, mode = 0o100644 } = {}) {
  const localRecords = [];
  const directoryRecords = [];
  let localOffset = 0;
  for (const [name, text] of files) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(text);
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const crc = checksum(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    localRecords.push(local, nameBytes, compressed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE((name.endsWith("/") ? 0o040755 : mode) * 65_536, 38);
    central.writeUInt32LE(localOffset, 42);
    directoryRecords.push(central, nameBytes);
    localOffset += local.length + nameBytes.length + compressed.length;
  }
  const directory = Buffer.concat(directoryRecords);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localRecords, directory, end]);
}

test("rejects invalid ZIP structure, file types, and compression", () => {
  expect(() => readZipEntries({ bytes: Buffer.from("bad") })).toThrow("no ZIP directory");
  const invalidDirectory = makeZip([["file", "x"]]);
  const centralOffset = invalidDirectory.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  invalidDirectory.writeUInt32LE(0, centralOffset);
  expect(() => readZipEntries({ bytes: invalidDirectory })).toThrow("invalid ZIP entry");
  const invalidLocal = makeZip([["file", "x"]]);
  invalidLocal.writeUInt32LE(0, 0);
  expect(() => readZipEntries({ bytes: invalidLocal })).toThrow("invalid local ZIP entry");
  const encrypted = makeZip([["file", "x"]]);
  encrypted.writeUInt16LE(1, 6);
  const encryptedCentral = encrypted.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  encrypted.writeUInt16LE(1, encryptedCentral + 8);
  expect(() => readZipEntries({ bytes: encrypted })).toThrow("encrypted data");
  expect(() => readZipEntries({ bytes: makeZip([["link", "x"]], { mode: 0o120777 }) })).toThrow(
    "link or special file",
  );
  const unsupported = makeZip([["file", "x"]]);
  const unsupportedCentral = unsupported.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  unsupported.writeUInt16LE(12, 8);
  unsupported.writeUInt16LE(12, unsupportedCentral + 10);
  expect(() => readZipEntries({ bytes: unsupported })).toThrow("unsupported compression method");
  const invalidEnd = makeZip([["file", "x"]]);
  invalidEnd.writeUInt16LE(1, invalidEnd.length - 2);
  expect(() => readZipEntries({ bytes: invalidEnd })).toThrow("no ZIP directory");
  expect(() => readZipEntries({ bytes: "not a buffer" })).toThrow("must be a buffer");
});

test("checks the cumulative archive size limit", () => {
  expect(() =>
    readZipEntries({ bytes: makeZip([["file", "a lot of content"]]), maximumBytes: 2 }),
  ).toThrow("size limit");
});

test("ignores directory entries", () => {
  const entries = readZipEntries({
    bytes: makeZip([
      ["folder/", ""],
      ["folder/file", "x"],
    ]),
  });
  expect(entries.map(({ name }) => name)).toEqual(["folder/file"]);
});

test("rejects a local ZIP name that differs from its central directory name", () => {
  const archive = makeZip([["package.rpm", "x"]]);
  archive.write("other.rpm", 30);
  expect(() => readZipEntries({ bytes: archive })).toThrow("names do not match");
});

test("rejects local payloads that cross into the ZIP directory", () => {
  const archive = makeZip([["file", "x"]]);
  const centralOffset = archive.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  archive.writeUInt32LE(1000, centralOffset + 20);
  expect(() => readZipEntries({ bytes: archive })).toThrow("local data boundary");
});

test("rejects a central directory outside its declared bounds", () => {
  const archive = makeZip([["file", "x"]]);
  archive.writeUInt32LE(1000, archive.length - 22 + 12);
  expect(() => readZipEntries({ bytes: archive })).toThrow("directory bounds");
});

test("rejects a central entry that exceeds its directory", () => {
  const archive = makeZip([["file", "x"]]);
  const centralOffset = archive.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  archive.writeUInt16LE(0xffff, centralOffset + 28);
  expect(() => readZipEntries({ bytes: archive })).toThrow("directory bounds");
});

test("rejects a local record beyond the local data boundary", () => {
  const archive = makeZip([["file", "x"]]);
  const centralOffset = archive.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  archive.writeUInt32LE(1000, centralOffset + 42);
  expect(() => readZipEntries({ bytes: archive })).toThrow("invalid local ZIP entry");
});

test("checks each local range and rejects overlapping entries", () => {
  const distinct = makeZip([
    ["first", "x"],
    ["second", "y"],
  ]);
  expect(readZipEntries({ bytes: distinct })).toHaveLength(2);
  const overlapping = makeZip([
    ["same", "x"],
    ["same", "y"],
  ]);
  const firstCentral = overlapping.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  const secondCentral = overlapping.indexOf(
    Buffer.from([0x50, 0x4b, 0x01, 0x02]),
    firstCentral + 4,
  );
  overlapping.writeUInt32LE(0, secondCentral + 42);
  expect(() => readZipEntries({ bytes: overlapping })).toThrow("local entries overlap");
});
