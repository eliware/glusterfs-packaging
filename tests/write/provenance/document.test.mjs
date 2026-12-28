import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import createProvenanceDocument from "../../../src/write/provenance/document.mjs";

test("builds a versioned provenance document with checksum records", () => {
  const files = [
    { path: "package.rpm", sha256: "a".repeat(64), size: 10 },
    { path: "build.log", sha256: "b".repeat(64), size: 20 },
  ];
  const checksums = `${files.map((file) => `${file.sha256}  ${file.path}`).join("\n")}\n`;
  const addMetadataVersion = jest.fn((record) => ({ ...record, metadata_version: 2 }));
  expect(
    createProvenanceDocument({
      record: { run: "run-1" },
      files,
      createHash,
      addMetadataVersion,
      now: () => new Date("2026-11-27T12:30:45.123Z"),
    }),
  ).toEqual({
    checksums,
    provenance: {
      schema: 1,
      generated: "2026-11-27T12:30:45Z",
      record: { run: "run-1" },
      files,
      checksums_sha256: createHash("sha256").update(checksums).digest("hex"),
      metadata_version: 2,
    },
  });
  expect(addMetadataVersion).toHaveBeenCalledTimes(1);
});
