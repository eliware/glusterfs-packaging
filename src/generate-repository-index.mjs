import { createHash as createNodeHash } from "node:crypto";
import path from "node:path";
import { createReadStream as readStream } from "node:fs";
import { readdir as readDirectory, stat as statPath } from "node:fs/promises";
import {
  readMetadata as readMetadataFile,
  writeMetadata as writeMetadataFile,
} from "./metadata/io.mjs";

const ignored = new Set([
  ".generations",
  "publication.lock",
  "repository-index.json",
  "repository-index.json.asc",
  "release-manifest.json",
  "release-manifest.json.asc",
]);

export default async function generateRepositoryIndex(
  root,
  output = path.join(root || "", "metadata/repository-index.json"),
  dependencies = {},
) {
  const {
    readDir = readDirectory,
    stat = statPath,
    createReadStream = readStream,
    createHash = createNodeHash,
    readMetadata = readMetadataFile,
    writeMetadata = writeMetadataFile,
    now = () => new Date(),
    log = console.log,
  } = dependencies;
  if (!root) throw new Error("missing --root");
  const directories = {};
  async function scan(directory, relative = "/") {
    const directoryPath = normalizedDirectory(relative);
    const entries = [];
    let directoryEntries;
    try {
      directoryEntries = await readDir(directory, { withFileTypes: true });
    } catch (error) {
      throw pathError("read repository directory", directory, error);
    }
    for (const entry of directoryEntries) {
      if (ignored.has(entry.name) || entry.name.startsWith(".")) continue;
      const fullPath = path.join(directory, entry.name);
      let info;
      try {
        info = await stat(fullPath);
      } catch (error) {
        throw pathError("inspect repository path", fullPath, error);
      }
      const isDirectory = info.isDirectory();
      const item = {
        name: entry.name,
        type: isDirectory ? "directory" : "file",
        size: isDirectory ? null : info.size,
        modified: info.mtime.toISOString(),
        href: href(directoryPath, entry.name, isDirectory),
      };
      if (!isDirectory) {
        item.sha256 = await hashFile(fullPath, createHash, createReadStream);
        const packageInfo = packageMetadata(entry.name);
        if (packageInfo) item.package = packageInfo;
      }
      entries.push(item);
    }
    entries.sort(
      (left, right) =>
        Number(right.type === "directory") - Number(left.type === "directory") ||
        left.name.localeCompare(right.name, undefined, { sensitivity: "base" }),
    );
    directories[directoryPath] = {
      path: directoryPath,
      entries,
      total: entries.length,
    };
    for (const metadataName of [
      "validation.json",
      "container-validation.json",
      "metadata.json",
      "provenance.json",
    ]) {
      try {
        directories[directoryPath][metadataName.replace(".json", "")] = await readMetadata(
          path.join(directory, metadataName),
        );
      } catch (error) {
        // Metadata is optional for ordinary repository directories.
        if (error.code !== "ENOENT")
          log(
            `Could not read optional repository metadata ${path.join(directory, metadataName)}: ${error.message}`,
          );
      }
    }
    for (const entry of entries.filter((item) => item.type === "directory"))
      await scan(path.join(directory, entry.name), `${directoryPath}${entry.name}/`);
  }
  await scan(root);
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

function normalizedDirectory(value) {
  if (!value || value === "/") return "/";
  return `/${value.replace(/^\/+|\/+$/g, "")}/`;
}

function href(directory, name, directoryEntry) {
  return `${directory}${encodeURIComponent(name)}${directoryEntry ? "/" : ""}`;
}

function hashFile(file, createHash, createReadStream) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(file);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.once("error", (error) => reject(pathError("hash repository file", file, error)));
    stream.once("end", () => resolve(hash.digest("hex")));
  });
}

function pathError(action, target, error) {
  return new Error(`Could not ${action} ${target}: ${error.message}`, { cause: error });
}

function packageMetadata(name) {
  if (name.endsWith(".rpm")) return { format: "rpm", filename: name };
  if (name.endsWith(".deb")) return { format: "deb", filename: name };
  return undefined;
}
