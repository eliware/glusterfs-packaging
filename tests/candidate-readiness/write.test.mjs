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
  const directory = "/workspace/empty-candidate";
  await fs.api.mkdir(directory, { recursive: true });
  const emptyResult = await writeManifest({ candidateDir: directory, packageDir: directory });
  expect(emptyResult.manifest.package_dir).toBe(".");
  expect(emptyResult.manifest.files).toEqual([]);
  expect(JSON.parse(await fs.api.readFile(emptyResult.readyPath, "utf8")).file_count).toBe(0);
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

import {
  expect as m_src_candidate_readiness_mjs_expect,
  jest as m_src_candidate_readiness_mjs_jest,
  test as m_src_candidate_readiness_mjs_test,
} from "@jest/globals";
const m_src_candidate_readiness_mjs_wait = m_src_candidate_readiness_mjs_jest.fn(async () => ({
  ready: true,
}));
const m_src_candidate_readiness_mjs_write = m_src_candidate_readiness_mjs_jest.fn(async () => ({
  written: true,
}));
m_src_candidate_readiness_mjs_jest.unstable_mockModule(
  "../../src/candidate-readiness/wait.mjs",
  () => ({
    default: m_src_candidate_readiness_mjs_wait,
  }),
);
m_src_candidate_readiness_mjs_jest.unstable_mockModule(
  "../../src/candidate-readiness/write.mjs",
  () => ({
    default: m_src_candidate_readiness_mjs_write,
  }),
);
const { default: m_src_candidate_readiness_mjs_waitForCandidate } =
  await import("../../src/candidate-readiness/wait.mjs");
const { default: m_src_candidate_readiness_mjs_writeCandidateManifest } =
  await import("../../src/candidate-readiness/write.mjs");
m_src_candidate_readiness_mjs_test(
  "routes public manifest operations to their implementations",
  async () => {
    await m_src_candidate_readiness_mjs_expect(
      m_src_candidate_readiness_mjs_waitForCandidate({
        candidateDir: "/candidate",
      }),
    ).resolves.toEqual({
      ready: true,
    });
    await m_src_candidate_readiness_mjs_expect(
      m_src_candidate_readiness_mjs_writeCandidateManifest({
        candidateDir: "/candidate",
      }),
    ).resolves.toEqual({
      written: true,
    });
    m_src_candidate_readiness_mjs_expect(m_src_candidate_readiness_mjs_wait).toHaveBeenCalledWith({
      candidateDir: "/candidate",
    });
    m_src_candidate_readiness_mjs_expect(m_src_candidate_readiness_mjs_write).toHaveBeenCalledWith({
      candidateDir: "/candidate",
    });
  },
);
