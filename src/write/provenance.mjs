import { createHash as createNodeHash } from "node:crypto";
import {
  cp as copyPath,
  mkdir as createDirectory,
  readFile as readFileText,
  readdir as readDirectory,
  stat as statPath,
  writeFile as writeFileText,
} from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import withMetadataVersion from "../metadata/version/with-version.mjs";
import signProvenance from "./provenance/sign.mjs";
import collectProvenanceFiles from "./provenance/files.mjs";
import createProvenanceDocument from "./provenance/document.mjs";
import persistProvenance from "./provenance/persist.mjs";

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
  const { checksums, provenance } = createProvenanceDocument({
    record,
    files,
    createHash,
    addMetadataVersion,
    now,
  });
  await persistProvenance({
    outputDir,
    checksums,
    provenance,
    createDir,
    writeFile,
    sign: signProvenance,
    readEnv,
    environment,
    executeInteractive,
    warn,
  });
  log(`Wrote provenance record with ${files.length} files to ${outputDir}`);
}
