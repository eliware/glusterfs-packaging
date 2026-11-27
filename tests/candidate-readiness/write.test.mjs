import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import createFsPromisesMock from "../../test-fixtures/mocks/fs-promises.mjs";

const fs = createFsPromisesMock(jest);
jest.unstable_mockModule("node:fs/promises", () => fs.api);
const { default: writeManifest } = await import("../../src/candidate-readiness/write.mjs");

test("writes sorted file hashes and atomic ready markers", async () => {
  const candidateDir = "/workspace/candidate";
  const packageDir = path.posix.join(candidateDir, "packages");
  await fs.api.mkdir(packageDir, { recursive: true });
  await fs.api.mkdir(path.posix.join(packageDir, "nested"));
  await fs.api.writeFile(path.posix.join(packageDir, "z.rpm"), "z-package");
  await fs.api.writeFile(path.posix.join(packageDir, "nested/a.rpm"), "a-package");
  await fs.api.writeFile(path.posix.join(packageDir, ".candidate-manifest.json"), "ignored");
  await fs.api.writeFile(path.posix.join(packageDir, ".candidate-ready.json"), "ignored");
  const result = await writeManifest({ candidateDir, packageDir });
  expect(result.manifest.package_dir).toBe("packages");
  expect(result.manifest.files.map((entry) => entry.path)).toEqual(["nested/a.rpm", "z.rpm"]);
  expect(result.manifest.files.map((entry) => entry.bytes)).toEqual([9, 9]);
  const ready = JSON.parse(await fs.api.readFile(result.readyPath, "utf8"));
  expect(ready).toMatchObject({
    manifest: ".candidate-manifest.json",
    file_count: 2,
  });
  expect(fs.api.rename).toHaveBeenCalledTimes(2);
});

test("writes an empty manifest when the candidate and package paths match", async () => {
  const directory = "/workspace/empty-candidate";
  await fs.api.mkdir(directory, { recursive: true });
  const result = await writeManifest({ candidateDir: directory, packageDir: directory });
  expect(result.manifest.package_dir).toBe(".");
  expect(result.manifest.files).toEqual([]);
  expect(JSON.parse(await fs.api.readFile(result.readyPath, "utf8")).file_count).toBe(0);
});

test("rejects package folders with unsupported entries", async () => {
  const packageDir = "/workspace/unsupported";
  await fs.api.mkdir(packageDir, { recursive: true });
  fs.api.readdir.mockImplementationOnce(async () => [
    { name: "socket", isDirectory: () => false, isFile: () => false },
  ]);
  await expect(writeManifest({ candidateDir: "/workspace/candidate", packageDir })).rejects.toThrow(
    "candidate contains unsupported entry: /workspace/unsupported/socket",
  );
});
