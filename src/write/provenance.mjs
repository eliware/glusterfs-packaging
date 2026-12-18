import { createHash as createNodeHash } from "node:crypto";
import {
  cp as copyPath,
  mkdir as createDirectory,
  readFile as readFileText,
  readdir as readDirectory,
  stat as statPath,
  writeFile as writeFileText,
} from "node:fs/promises";
import path from "node:path";
import { default as env } from "../lib/env.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import withMetadataVersion from "../metadata/version/with-version.mjs";
import signProvenance from "./provenance/sign.mjs";
import collectProvenanceFiles from "./provenance/files.mjs";

export default async function writeProvenance(
  { outputDir, recordFile, assets = [], trees = [], treeRoots = [] } = {},
  dependencies = {},
) {
  const {
    readEnv = env,
    copy = copyPath,
    createDir = createDirectory,
    readFile = readFileText,
    readDir = readDirectory,
    stat = statPath,
    writeFile = writeFileText,
    createHash = createNodeHash,
    executeInteractive = runInteractive,
    addMetadataVersion = withMetadataVersion,
    environment = process.env,
    now = () => new Date(),
    log = console.log,
    warn = console.warn,
  } = dependencies;
  if (!outputDir || !recordFile)
    throw new Error("usage: write-provenance.mjs --output-dir DIR --record-json FILE");
  const record = JSON.parse(await readFile(recordFile, "utf8"));
  const files = await collectProvenanceFiles({
    outputDir,
    assets,
    trees,
    treeRoots,
    createDir,
    copy,
    readFile,
    readDir,
    stat,
    createHash,
  });
  const checksums = `${files.map((file) => `${file.sha256}  ${file.path}`).join("\n")}\n`;
  const checksumHash = createHash("sha256").update(checksums).digest("hex");
  const generated = now()
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");
  const provenance = addMetadataVersion({
    schema: 1,
    generated,
    record,
    files,
    checksums_sha256: checksumHash,
  });
  await createDir(outputDir, { recursive: true });
  await writeFile(path.join(outputDir, "checksums.sha256"), checksums);
  const provenanceFile = path.join(outputDir, "provenance.json");
  await writeFile(provenanceFile, `${JSON.stringify(provenance, null, 2)}\n`);
  await signProvenance({ readEnv, environment, executeInteractive, provenanceFile, warn });
  log(`Wrote provenance record with ${files.length} files to ${outputDir}`);
}
