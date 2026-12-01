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
import { env, runInteractive } from "../lib.mjs";
import withMetadataVersion from "../metadata/version/with-version.mjs";
import signProvenance from "./sign-provenance.mjs";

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
  const files = [];
  const hashFile = async (file) => {
    const hash = createHash("sha256");
    const contents = await readFile(file);
    hash.update(contents);
    return { sha256: hash.digest("hex"), size: contents.byteLength };
  };
  const addFile = async (label, file, publicPath = label) => {
    const info = await stat(file);
    if (!info.isFile()) throw new Error(`${label} is not a file: ${file}`);
    files.push({ label, path: publicPath, ...(await hashFile(file)) });
  };
  const walk = async (directory, prefix) => {
    for (const entry of await readDir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(file, `${prefix}/${entry.name}`);
      else if (entry.isFile()) await addFile(`${prefix}/${entry.name}`, file);
      else throw new Error(`provenance tree contains unsupported entry: ${file}`);
    }
  };
  const walkRoot = async (directory, prefix = "") => {
    for (const entry of await readDir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walkRoot(file, relative);
      else if (entry.isFile()) await addFile(relative, file, relative);
      else throw new Error(`provenance tree contains unsupported entry: ${file}`);
    }
  };
  for (const [label, file] of assets) {
    if (!label || !file) throw new Error("--asset requires LABEL FILE");
    const destination = path.join(outputDir, "assets", path.basename(file));
    await createDir(path.dirname(destination), { recursive: true });
    await copy(file, destination);
    await addFile(label, destination, `assets/${path.basename(file)}`);
  }
  for (const [label, directory] of trees) {
    if (!label || !directory) throw new Error("--tree requires LABEL DIRECTORY");
    await walk(directory, label);
  }
  for (const directory of treeRoots) await walkRoot(directory);
  files.sort((left, right) => left.path.localeCompare(right.path));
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
