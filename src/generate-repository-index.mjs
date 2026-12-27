import { createHash as createNodeHash } from "node:crypto";
import path from "node:path";
import scanRepository from "./repository-index/scan.mjs";
import pathError from "./repository-index/error.mjs";
import { createReadStream as readStream } from "node:fs";
import { lstat as lstatPath, readdir as readDirectory } from "node:fs/promises";
import { default as readMetadataFile } from "./metadata/io/read.mjs";
import { default as writeMetadataFile } from "./metadata/io/write.mjs";

export default async function generateRepositoryIndex(
  root,
  output = path.join(root || "", "metadata/repository-index.json"),
  dependencies = {},
) {
  const {
    readDir = readDirectory,
    lstat = lstatPath,
    createReadStream = readStream,
    createHash = createNodeHash,
    readMetadata = readMetadataFile,
    writeMetadata = writeMetadataFile,
    now = () => new Date(),
    log = console.log,
  } = dependencies;
  if (!root) throw new Error("missing --root");
  const directories = await scanRepository(root, {
    readDir,
    lstat,
    createHash,
    createReadStream,
    readMetadata,
    log,
  });
  const index = {
    schema: 1,
    generated: now()
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z"),
    directories,
  };
  try {
    await writeMetadata(output, index, {
      atomic: true,
      required: ["schema", "generated", "directories"],
    });
  } catch (error) {
    throw pathError("write repository index", output, error);
  }
  log(`Generated repository index with ${Object.keys(directories).length} directories`);
}
