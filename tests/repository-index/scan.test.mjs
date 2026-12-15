import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { expect, jest, test } from "@jest/globals";
import scanRepository from "../../src/repository-index/scan.mjs";

test("scans nested directories and excludes publication state", async () => {
  const deps = {
    readDir: async (dir) =>
      (dir === "/repo" ? [".generations", "publication.lock", "child"] : ["a.rpm"]).map((name) => ({
        name,
      })),
    stat: async (file) => ({
      isDirectory: () => file.endsWith("child"),
      size: 3,
      mtime: new Date(0),
    }),
    createHash,
    createReadStream: () => Readable.from(["abc"]),
    readMetadata: async () => {
      throw Object.assign(new Error("missing"), { code: "ENOENT" });
    },
    log: jest.fn(),
  };
  const result = await scanRepository("/repo", deps);
  expect(result["/"].entries).toHaveLength(1);
  expect(result["/child/"].entries[0]).toMatchObject({ name: "a.rpm", package: { format: "rpm" } });
});
