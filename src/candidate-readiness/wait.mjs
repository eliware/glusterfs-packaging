import crypto from "node:crypto";
import path from "node:path";
import { lstat as defaultLstat, readFile as defaultReadFile } from "node:fs/promises";
const MANIFEST_NAME = ".candidate-manifest.json";
const READY_NAME = ".candidate-ready.json";
const digestBuffer = (contents) => crypto.createHash("sha256").update(contents).digest("hex");
async function verifyCandidateOnce({ candidateDir, packageDir, readFile, lstat }) {
  const candidate = path.posix.resolve(candidateDir);
  const packages = path.posix.resolve(packageDir);
  const readyPath = path.posix.join(candidate, READY_NAME);
  const ready = JSON.parse(await readFile(readyPath, "utf8"));
  const manifestPath = path.posix.join(candidate, ready.manifest || MANIFEST_NAME);
  const manifestContents = await readFile(manifestPath);
  if (digestBuffer(manifestContents) !== ready.manifest_sha256)
    throw new Error("candidate manifest hash is not stable");
  const manifest = JSON.parse(manifestContents.toString("utf8"));
  const expectedPackageDir = path.posix.resolve(candidate, manifest.package_dir);
  if (expectedPackageDir !== packages)
    throw new Error(
      `candidate package directory mismatch: expected ${expectedPackageDir}, got ${packages}`,
    );
  if (manifest.files.length !== ready.file_count)
    throw new Error("candidate file count does not match its ready marker");
  for (const entry of manifest.files) {
    const file = path.posix.resolve(packages, entry.path);
    if (file !== packages && !file.startsWith(`${packages}${path.posix.sep}`))
      throw new Error(`candidate manifest path escapes package directory: ${entry.path}`);
    const information = await lstat(file);
    if (!information.isFile()) throw new Error(`candidate file is missing: ${entry.path}`);
    if (information.size !== entry.bytes)
      throw new Error(`candidate file size changed: ${entry.path}`);
    const contents = await readFile(file);
    if (digestBuffer(contents) !== entry.sha256)
      throw new Error(`candidate file hash changed: ${entry.path}`);
  }
  return manifest;
}

export default async function waitForCandidate({
  candidateDir,
  packageDir,
  timeoutMs = 120000,
  intervalMs = 2000,
  readFile = defaultReadFile,
  lstat = defaultLstat,
  now = Date.now,
  sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
}) {
  const deadline = now() + timeoutMs;
  let lastError;
  while (now() < deadline) {
    try {
      const manifest = await verifyCandidateOnce({ candidateDir, packageDir, readFile, lstat });
      return manifest;
    } catch (error) {
      lastError = error;
      await sleep(Math.min(intervalMs, Math.max(100, deadline - now())));
    }
  }
  throw new Error(
    `candidate was not ready after ${Math.ceil(timeoutMs / 1000)}s: ${lastError?.message || lastError}`,
    { cause: lastError },
  );
}
