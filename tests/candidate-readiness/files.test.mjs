import { createHash } from "node:crypto";
import { expect, test } from "@jest/globals";
import listCandidateReadinessFiles from "../../src/candidate-readiness/files.mjs";

const entry = (name, type) => ({
  name,
  isDirectory: () => type === "directory",
  isFile: () => type === "file",
});

test("walks candidate files, skips markers, hashes content, and sorts paths", async () => {
  const files = await listCandidateReadinessFiles("/package", {
    readdir: async (directory) =>
      directory === "/package"
        ? [
            entry("z.rpm", "file"),
            entry("nested", "directory"),
            entry(".candidate-ready.json", "file"),
          ]
        : [entry("a.rpm", "file")],
    readFile: async () => Buffer.from("rpm"),
  });
  expect(files).toEqual([
    { path: "nested/a.rpm", bytes: 3, sha256: createHash("sha256").update("rpm").digest("hex") },
    { path: "z.rpm", bytes: 3, sha256: createHash("sha256").update("rpm").digest("hex") },
  ]);
});

test("rejects unsupported candidate entries", async () => {
  await expect(
    listCandidateReadinessFiles("/package", { readdir: async () => [entry("link", "link")] }),
  ).rejects.toThrow("unsupported entry");
});
