import crypto from "node:crypto";
import path from "node:path";
import { mkdir, rm } from "node:fs/promises";
import durableWrite from "./durable-write.mjs";
import listCandidateReadinessFiles from "./files.mjs";
const MANIFEST_NAME = ".candidate-manifest.json";
const READY_NAME = ".candidate-ready.json";
const digestBuffer = (contents) => crypto.createHash("sha256").update(contents).digest("hex");
export default async function writeCandidateManifest({ candidateDir, packageDir }) {
  const candidate = path.posix.resolve(candidateDir);
  const packages = path.posix.resolve(packageDir);
  await mkdir(candidate, { recursive: true });
  const relativePackageDir = path.posix.relative(candidate, packages) || ".";
  const entries = await listCandidateReadinessFiles(packages);
  const manifest = {
    schema: 1,
    generated: new Date().toISOString(),
    package_dir: relativePackageDir.split(path.posix.sep).join("/"),
    files: entries,
  };
  const manifestContents = `${JSON.stringify(manifest, null, 2)}\n`;
  const manifestPath = path.posix.join(candidate, MANIFEST_NAME);
  const readyPath = path.posix.join(candidate, READY_NAME);
  await rm(readyPath, { force: true });
  await durableWrite(manifestPath, manifestContents);
  await durableWrite(
    readyPath,
    `${JSON.stringify(
      {
        schema: 1,
        manifest: MANIFEST_NAME,
        manifest_sha256: digestBuffer(Buffer.from(manifestContents)),
        file_count: entries.length,
      },
      null,
      2,
    )}\n`,
  );
  return { manifest, manifestPath, readyPath };
}
