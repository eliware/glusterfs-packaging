import { createHash } from "node:crypto";
import { readFile as read, realpath as resolveRealPath, stat as getStat } from "node:fs/promises";
import path from "node:path";
import { default as runCommand } from "./lib/run.mjs";
import verifyProvenanceSignature from "./verify-provenance/signature.mjs";
import resolveProvenancePath from "./verify-provenance/paths.mjs";

export default async function verifyProvenance(directory = process.argv[2], dependencies = {}) {
  const {
    readFile = read,
    stat = getStat,
    realpath = resolveRealPath,
    run = runCommand,
    environment = process.env,
    log = console.log,
    warn = console.warn,
    treeRoot = (() => {
      const index = process.argv.indexOf("--tree-root");
      return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : directory;
    })(),
  } = dependencies;
  if (!directory) throw new Error("usage: verify-provenance.mjs PROVENANCE_DIR");
  const provenanceFile = path.join(directory, "provenance.json");
  const checksumsFile = path.join(directory, "checksums.sha256");
  const provenance = JSON.parse(await readFile(provenanceFile, "utf8"));
  const checksums = await readFile(checksumsFile, "utf8");
  const expected = new Map();
  for (const line of checksums.trim().split(/\r?\n/).filter(Boolean)) {
    const match = /^([0-9a-f]{64})  (.+)$/.exec(line);
    if (!match) throw new Error(`invalid checksum line: ${line}`);
    if (expected.has(match[2])) throw new Error(`duplicate checksum path: ${match[2]}`);
    expected.set(match[2], match[1]);
  }
  const provenanceFiles = provenance.files || [];
  const listedPaths = new Set(provenanceFiles.map((file) => file.path));
  if (listedPaths.size !== provenanceFiles.length)
    throw new Error("provenance contains duplicate file paths");
  for (const file of expected.keys())
    if (
      !listedPaths.has(file) ||
      resolveProvenancePath(file, { directory, treeRoot }).relativePath !== file
    )
      throw new Error(`checksum manifest contains unlisted file: ${file}`);
  for (const file of provenanceFiles) {
    const { filePath } = resolveProvenancePath(file.path, { directory, treeRoot });
    const root = file.path.startsWith("assets/") ? directory : treeRoot;
    const [realRoot, realFile] = await Promise.all([realpath(root), realpath(filePath)]);
    if (realFile !== realRoot && !realFile.startsWith(`${realRoot}${path.sep}`))
      throw new Error(`provenance path escapes its root: ${file.path}`);
    const info = await stat(filePath);
    const digest = createHash("sha256")
      .update(await readFile(filePath))
      .digest("hex");
    if (info.size !== file.size || digest !== file.sha256)
      throw new Error(`provenance hash mismatch: ${file.path}`);
    if (expected.get(file.path) !== digest)
      throw new Error(`checksum manifest mismatch: ${file.path}`);
  }
  const checksumHash = createHash("sha256").update(checksums).digest("hex");
  if (checksumHash !== provenance.checksums_sha256)
    throw new Error("checksum manifest digest does not match provenance");
  await verifyProvenanceSignature({ directory, provenanceFile, stat, run, environment, warn });
  log(`Verified provenance for ${provenance.record?.kind || "record"}`);
}
