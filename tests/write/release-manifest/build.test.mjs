import { createHash } from "node:crypto";
import { expect, test } from "@jest/globals";
import buildReleaseManifest from "../../../src/write/release-manifest/build.mjs";

test("includes file artifacts and hashes the original metadata bytes", async () => {
  const manifest = await buildReleaseManifest({
    root: "/repo",
    generation: "g1",
    createHash,
    now: () => new Date("2026-12-01T00:00:00Z"),
    readFile: async () => "bytes",
    readMetadata: async (file) =>
      file.endsWith("catalog.json")
        ? { images: ["image"] }
        : {
            directories: {
              "/": {
                entries: [{ type: "file", href: "/a.rpm", sha256: "abc" }, { type: "directory" }],
              },
            },
          },
  });
  expect(manifest.artifacts).toEqual([
    { path: "/a.rpm", size: undefined, modified: undefined, sha256: "abc" },
  ]);
  expect(manifest.catalog_sha256).toBe(createHash("sha256").update("bytes").digest("hex"));
  expect(manifest).not.toHaveProperty("images");
});
