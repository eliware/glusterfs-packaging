import { createHash } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import { test, expect } from "@jest/globals";
import readCandidateArchive from "../../src/conductor/read-candidate-archive.mjs";
import packageWorkflowArchive from "../../test-fixtures/package-workflow-archive.mjs";

function checksum(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit += 1) value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
  }
  return (value ^ 0xffffffff) >>> 0;
}

function makeZip(files, { method = 0, mode = 0o100644, corrupt = false } = {}) {
  const localRecords = [];
  const directoryRecords = [];
  let localOffset = 0;
  for (const [name, text] of files) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(text);
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const crc = (checksum(data) ^ (corrupt ? 1 : 0)) >>> 0;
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
    central.writeUInt32LE(mode * 65_536, 38);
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

const digest = (value) => createHash("sha256").update(value).digest("hex");
const rpm = Buffer.from("rpm-content");
const manifest = JSON.stringify({
  request_id: "request-1",
  files: [{ name: "candidate/package.rpm", sha256: digest(rpm) }],
});

test("reads stored and deflated files from a verified candidate archive", () => {
  const files = [
    ["bundle.json", manifest],
    ["candidate/package.rpm", rpm.toString()],
  ];
  const stored = readCandidateArchive({
    bytes: packageWorkflowArchive(files),
    expected: { request_id: "request-1" },
  });
  expect(stored.entries.map(({ name }) => name)).toEqual(["bundle.json", "candidate/package.rpm"]);
  expect(stored.entries[1].data).toEqual(rpm);
  const deflated = readCandidateArchive({
    bytes: makeZip(files, { method: 8 }),
    expected: { request_id: "request-1" },
  });
  expect(deflated.entries.map(({ name }) => name)).toEqual([
    "bundle.json",
    "candidate/package.rpm",
  ]);
  expect(deflated.entries[1].data).toEqual(rpm);
});

test("rejects invalid archives, links, unsafe paths, duplicates, and excess data", () => {
  expect(() => readCandidateArchive({ bytes: Buffer.from("bad"), expected: {} })).toThrow(
    "no ZIP directory",
  );
  expect(() =>
    readCandidateArchive({ bytes: makeZip([["../escape", "x"]]), expected: {} }),
  ).toThrow("unsafe path");
  expect(() =>
    readCandidateArchive({ bytes: makeZip([["link", "x"]], { mode: 0o120777 }), expected: {} }),
  ).toThrow("link or special file");
  expect(() =>
    readCandidateArchive({
      bytes: makeZip([
        ["bundle.json", "{}"],
        ["bundle.json", "{}"],
      ]),
      expected: {},
    }),
  ).toThrow("duplicate paths");
  expect(() =>
    readCandidateArchive({
      bytes: makeZip([["bundle.json", "{}"]], { corrupt: true }),
      expected: {},
    }),
  ).toThrow("corrupt");
  expect(() =>
    readCandidateArchive({
      bytes: makeZip([["bundle.json", "a lot of content"]]),
      expected: {},
      maximumBytes: 2,
    }),
  ).toThrow("size limit");
});

test("rejects malformed headers, encryption, and unsupported compression", () => {
  const invalidDirectory = makeZip([["bundle.json", "{}"]]);
  const centralOffset = invalidDirectory.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  invalidDirectory.writeUInt32LE(0, centralOffset);
  expect(() => readCandidateArchive({ bytes: invalidDirectory, expected: {} })).toThrow(
    "invalid ZIP entry",
  );
  const invalidLocal = makeZip([["bundle.json", "{}"]]);
  invalidLocal.writeUInt32LE(0, 0);
  expect(() => readCandidateArchive({ bytes: invalidLocal, expected: {} })).toThrow(
    "invalid local ZIP entry",
  );
  const encrypted = makeZip([["bundle.json", "{}"]]);
  encrypted.writeUInt16LE(1, 6);
  const encryptedCentral = encrypted.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  encrypted.writeUInt16LE(1, encryptedCentral + 8);
  expect(() => readCandidateArchive({ bytes: encrypted, expected: {} })).toThrow("encrypted data");
  const unsupported = makeZip([["bundle.json", "{}"]]);
  const unsupportedCentral = unsupported.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  unsupported.writeUInt16LE(12, 8);
  unsupported.writeUInt16LE(12, unsupportedCentral + 10);
  expect(() => readCandidateArchive({ bytes: unsupported, expected: {} })).toThrow(
    "unsupported compression method",
  );
  const invalidEnd = makeZip([["bundle.json", "{}"]]);
  invalidEnd.writeUInt16LE(1, invalidEnd.length - 2);
  expect(() => readCandidateArchive({ bytes: invalidEnd, expected: {} })).toThrow(
    "no ZIP directory",
  );
  expect(() => readCandidateArchive({ bytes: "not a buffer", expected: {} })).toThrow(
    "must be a buffer",
  );
});

test("ignores directory entries before verifying files", () => {
  const data = Buffer.from("candidate data");
  const bundleJson = JSON.stringify({
    request_id: "request-1",
    files: [
      {
        name: "candidate/file",
        sha256: createHash("sha256").update(data).digest("hex"),
      },
    ],
  });
  const result = readCandidateArchive({
    bytes: makeZip([
      ["candidate/", ""],
      ["bundle.json", bundleJson],
      ["candidate/file", data.toString()],
    ]),
    expected: { request_id: "request-1" },
  });
  expect(result.entries.map(({ name }) => name)).toEqual(["bundle.json", "candidate/file"]);
});
