import { createHash } from "node:crypto";
import { readFile as read, stat as getStat } from "node:fs/promises";
import path from "node:path";
import { run as runCommand } from "./lib.mjs";

export default async function verifyProvenance(directory = process.argv[2], dependencies = {}) {
  const {
    readFile = read,
    stat = getStat,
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
  const expected = new Map(
    checksums
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const match = /^([0-9a-f]{64})  (.+)$/.exec(line);
        if (!match) throw new Error(`invalid checksum line: ${line}`);
        return [match[2], match[1]];
      }),
  );
  const listedPaths = new Set((provenance.files || []).map((file) => file.path));
  const safePath = (value) => {
    if (!value || path.isAbsolute(value) || value.includes("\\"))
      throw new Error(`invalid provenance path: ${value}`);
    const normalized = path.posix.normalize(value);
    if (normalized === "." || normalized.startsWith("../") || normalized.includes("/../"))
      throw new Error(`invalid provenance path: ${value}`);
    return normalized;
  };
  for (const file of expected.keys())
    if (!listedPaths.has(file) || safePath(file) !== file)
      throw new Error(`checksum manifest contains unlisted file: ${file}`);
  for (const file of provenance.files || []) {
    const relativePath = safePath(file.path);
    const fileRoot = relativePath.startsWith("assets/") ? directory : treeRoot;
    const filePath = path.resolve(fileRoot, relativePath);
    const relativeToRoot = path.relative(path.resolve(fileRoot), filePath);
    if (relativeToRoot.startsWith("..") || path.isAbsolute(relativeToRoot))
      throw new Error(`provenance path escapes root: ${file.path}`);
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
  const signature = `${provenanceFile}.asc`;
  try {
    await stat(signature);
    await run("gpg", ["--batch", "--verify", signature, provenanceFile]);
  } catch (error) {
    if (
      environment.ALLOW_UNSIGNED_PROVENANCE === "1" &&
      environment.PROVENANCE_MODE === "development"
    )
      warn(`Signature verification skipped: ${error.message}`);
    else throw error;
  }
  log(`Verified provenance for ${provenance.record?.kind || "record"}`);
}
