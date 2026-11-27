import crypto from "node:crypto";
import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import createFsPromisesMock from "../../test-fixtures/mocks/fs-promises.mjs";

const fs = createFsPromisesMock(jest);
jest.unstable_mockModule("node:fs/promises", () => fs.api);
const { default: waitForCandidate } = await import("../../src/candidate-readiness/wait.mjs");
const candidateDir = "/workspace/candidate";
const packageDir = path.posix.join(candidateDir, "packages");
const readyPath = path.posix.join(candidateDir, ".candidate-ready.json");
const manifestPath = path.posix.join(candidateDir, ".candidate-manifest.json");
const digest = (value) => crypto.createHash("sha256").update(value).digest("hex");

const createFixture = async ({
  entryPath = "package.rpm",
  contents = Buffer.from("package"),
} = {}) => {
  await fs.api.mkdir(packageDir, { recursive: true });
  await fs.api.writeFile(path.posix.join(packageDir, entryPath), contents);
  const manifest = {
    schema: 1,
    package_dir: "packages",
    files: [{ path: entryPath, bytes: contents.length, sha256: digest(contents) }],
  };
  const manifestContents = Buffer.from(JSON.stringify(manifest));
  await fs.api.writeFile(manifestPath, manifestContents);
  await fs.api.writeFile(
    readyPath,
    JSON.stringify({
      schema: 1,
      manifest: ".candidate-manifest.json",
      manifest_sha256: digest(manifestContents),
      file_count: manifest.files.length,
    }),
  );
  return { manifest, manifestContents, contents };
};

const clock = (timeoutMs = 100) => {
  let current = 0;
  return {
    now: () => current,
    sleep: async (milliseconds) => {
      current += milliseconds;
    },
    timeoutMs,
  };
};

test("verifies ready manifests and payload hashes", async () => {
  const { manifest } = await createFixture();
  const time = clock();
  await expect(waitForCandidate({ candidateDir, packageDir, ...time })).resolves.toEqual(manifest);
});

test("uses the default wait timeout when a candidate is ready", async () => {
  const { manifest } = await createFixture();
  await expect(waitForCandidate({ candidateDir, packageDir, now: () => 0 })).resolves.toEqual(
    manifest,
  );
});

test("uses the default manifest name when the ready marker omits one", async () => {
  const { manifestContents, manifest } = await createFixture();
  await fs.api.writeFile(
    readyPath,
    JSON.stringify({ manifest_sha256: digest(manifestContents), file_count: 1 }),
  );
  const time = clock();
  await expect(waitForCandidate({ candidateDir, packageDir, ...time })).resolves.toEqual(manifest);
});

test("retries transient reads using the default timer and file readers", async () => {
  await createFixture();
  const readFile = jest
    .fn()
    .mockRejectedValueOnce(new Error("marker is not ready"))
    .mockImplementation((...args) => fs.api.readFile(...args));
  jest.useFakeTimers({ now: 0 });
  try {
    const operation = waitForCandidate({
      candidateDir,
      packageDir,
      timeoutMs: 100,
      intervalMs: 10,
      readFile,
    });
    await jest.advanceTimersByTimeAsync(10);
    await expect(operation).resolves.toMatchObject({ package_dir: "packages" });
  } finally {
    jest.useRealTimers();
  }
});

test("rejects unstable markers, package mismatches, and wrong file counts", async () => {
  const { manifest, manifestContents } = await createFixture();
  const time = clock();
  await fs.api.writeFile(readyPath, JSON.stringify({ manifest_sha256: "wrong", file_count: 1 }));
  await expect(
    waitForCandidate({ candidateDir, packageDir, timeoutMs: 1, ...time }),
  ).rejects.toThrow("candidate was not ready after 1s: candidate manifest hash is not stable");

  await fs.api.writeFile(
    readyPath,
    JSON.stringify({ manifest_sha256: digest(manifestContents), file_count: 1 }),
  );
  const wrongPackage = { ...manifest, package_dir: "other" };
  const wrongContents = Buffer.from(JSON.stringify(wrongPackage));
  await fs.api.writeFile(manifestPath, wrongContents);
  await fs.api.writeFile(
    readyPath,
    JSON.stringify({ manifest_sha256: digest(wrongContents), file_count: 1 }),
  );
  await expect(
    waitForCandidate({ candidateDir, packageDir, timeoutMs: 1, ...clock() }),
  ).rejects.toThrow("candidate package directory mismatch");

  const wrongCountContents = Buffer.from(JSON.stringify(manifest));
  await fs.api.writeFile(manifestPath, wrongCountContents);
  await fs.api.writeFile(
    readyPath,
    JSON.stringify({ manifest_sha256: digest(wrongCountContents), file_count: 2 }),
  );
  await expect(
    waitForCandidate({ candidateDir, packageDir, timeoutMs: 1, ...clock() }),
  ).rejects.toThrow("candidate file count does not match its ready marker");
});

test("rejects escaping, missing, resized, and changed package files", async () => {
  const { manifest, contents } = await createFixture();
  const time = clock(1);
  const assertManifest = async (file) => {
    const updated = { ...manifest, files: [file] };
    const bytes = Buffer.from(JSON.stringify(updated));
    await fs.api.writeFile(manifestPath, bytes);
    await fs.api.writeFile(
      readyPath,
      JSON.stringify({ manifest_sha256: digest(bytes), file_count: 1 }),
    );
    await expect(waitForCandidate({ candidateDir, packageDir, ...time })).rejects.toThrow();
  };
  await assertManifest({ path: "../outside", bytes: contents.length, sha256: digest(contents) });
  await assertManifest({ path: ".", bytes: 0, sha256: digest(contents) });
  await assertManifest({
    path: "package.rpm",
    bytes: contents.length + 1,
    sha256: digest(contents),
  });
  await assertManifest({ path: "package.rpm", bytes: contents.length, sha256: "wrong" });
});

test("reports timeout details when the ready marker never appears", async () => {
  const time = clock(15);
  const readFile = jest.fn(async () => {
    throw new Error("marker is missing");
  });
  await expect(
    waitForCandidate({
      candidateDir,
      packageDir,
      ...time,
      timeoutMs: 15,
      intervalMs: 10,
      readFile,
    }),
  ).rejects.toMatchObject({
    message: expect.stringContaining("marker is missing"),
    cause: expect.any(Error),
  });
  expect(readFile).toHaveBeenCalledTimes(2);
});

test("rejects an empty timeout before checking the candidate", async () => {
  await expect(
    waitForCandidate({
      candidateDir,
      packageDir,
      timeoutMs: 0,
      now: () => 0,
      readFile: jest.fn(),
      lstat: jest.fn(),
      sleep: jest.fn(),
    }),
  ).rejects.toMatchObject({
    message: "candidate was not ready after 0s: undefined",
    cause: undefined,
  });
});
