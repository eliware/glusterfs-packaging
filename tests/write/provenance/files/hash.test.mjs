import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import hashProvenanceFile from "../../../../src/write/provenance/files/hash.mjs";

test("hashes a file and creates its provenance record", async () => {
  const contents = Buffer.from("provenance data");
  const readFile = jest.fn(async () => contents);
  const stat = jest.fn(async () => ({ isFile: () => true }));
  const record = await hashProvenanceFile({
    label: "release signature",
    file: "/output/signature.asc",
    publicPath: "assets/signature.asc",
    readFile,
    stat,
    createHash,
  });
  expect(record).toEqual({
    label: "release signature",
    path: "assets/signature.asc",
    sha256: createHash("sha256").update(contents).digest("hex"),
    size: contents.byteLength,
  });
});

test("uses the label as its public path and rejects non-files", async () => {
  await expect(
    hashProvenanceFile({
      label: "root file",
      file: "/tree/file",
      readFile: async () => Buffer.from("contents"),
      stat: async () => ({ isFile: () => true }),
      createHash,
    }),
  ).resolves.toMatchObject({ label: "root file", path: "root file" });
  await expect(
    hashProvenanceFile({
      label: "folder",
      file: "/tree/folder",
      readFile: jest.fn(),
      stat: async () => ({ isFile: () => false }),
      createHash,
    }),
  ).rejects.toThrow("folder is not a file: /tree/folder");
});
