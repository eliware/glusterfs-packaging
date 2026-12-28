import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import verifyProvenancePayload from "../../src/verify-provenance/payload.mjs";

const digest = (value) => createHash("sha256").update(value).digest("hex");

test("checks listed payload hashes, checksum entries, and safe roots", async () => {
  const bytes = Buffer.from("payload");
  const checksums = `${digest(bytes)}  package.rpm\n`;
  const directory = path.resolve("/provenance");
  const readFile = jest.fn(async () => bytes);
  await expect(
    verifyProvenancePayload({
      directory,
      treeRoot: directory,
      provenance: {
        files: [{ path: "package.rpm", size: bytes.length, sha256: digest(bytes) }],
        checksums_sha256: digest(checksums),
      },
      expected: new Map([["package.rpm", digest(bytes)]]),
      checksums,
      readFile,
      stat: async () => ({ size: bytes.length }),
      realpath: async (value) => value,
    }),
  ).resolves.toBeUndefined();
});

test("rejects duplicate paths and checksum mismatches", async () => {
  const file = { path: "package.rpm", size: 1, sha256: "a".repeat(64) };
  const base = {
    directory: "/provenance",
    treeRoot: "/provenance",
    expected: new Map(),
    checksums: "",
    readFile: async () => Buffer.from("x"),
    stat: async () => ({ size: 1 }),
    realpath: async (value) => value,
  };
  await expect(
    verifyProvenancePayload({ ...base, provenance: { files: [file, file] } }),
  ).rejects.toThrow("duplicate file paths");
  await expect(
    verifyProvenancePayload({
      ...base,
      provenance: { files: [file], checksums_sha256: digest("") },
      expected: new Map([["package.rpm", "bad"]]),
    }),
  ).rejects.toThrow("hash mismatch");
});
