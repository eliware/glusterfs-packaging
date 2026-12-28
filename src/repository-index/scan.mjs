import path from "node:path";
import pathError from "./error.mjs";
import hashFile from "./hash.mjs";
import readDirectoryMetadata from "./metadata.mjs";
import packageMetadata from "./package.mjs";
import createRepositoryEntries from "./entry.mjs";

export default async function scanRepository(
  root,
  { readDir, lstat, createHash, createReadStream, readMetadata, log },
) {
  const directories = {};
  async function scan(directory, relative = "/") {
    const directoryPath = normalizedDirectory(relative);
    let directoryEntries;
    try {
      directoryEntries = await readDir(directory, { withFileTypes: true });
    } catch (error) {
      throw pathError("read repository directory", directory, error);
    }
    const entries = await createRepositoryEntries(
      directoryPath,
      directoryEntries,
      async (entry) => {
        const fullPath = path.join(directory, entry.name);
        let info;
        try {
          info = await lstat(fullPath);
        } catch (error) {
          throw pathError("inspect repository path", fullPath, error);
        }
        if (info.isSymbolicLink())
          throw pathError(
            "reject symbolic link in repository",
            fullPath,
            new Error("symbolic link"),
          );
        const isDirectory = info.isDirectory();
        const item = {
          name: entry.name,
          type: isDirectory ? "directory" : "file",
          size: isDirectory ? null : info.size,
          modified: info.mtime.toISOString(),
        };
        if (!isDirectory) {
          item.sha256 = await hashFile(fullPath, createHash, createReadStream);
          const packageInfo = packageMetadata(entry.name);
          if (packageInfo) item.package = packageInfo;
        }
        return item;
      },
    );
    directories[directoryPath] = {
      path: directoryPath,
      entries,
      total: entries.length,
    };
    Object.assign(
      directories[directoryPath],
      await readDirectoryMetadata(directory, readMetadata, log),
    );
    for (const entry of entries.filter((item) => item.type === "directory"))
      await scan(path.join(directory, entry.name), `${directoryPath}${entry.name}/`);
  }
  await scan(root);
  return directories;
}

function normalizedDirectory(value) {
  if (!value || value === "/") return "/";
  return `/${value.replace(/^\/+|\/+$/g, "")}/`;
}
