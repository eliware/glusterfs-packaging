import { Readable } from "node:stream";
import path from "node:path";

export default function createPublicationFileSystem(root) {
  const metadata = path.join(root, "metadata");
  const files = new Map(
    Object.entries({
      "catalog.json": '{"schema":1,"images":[]}\n',
      "packages.json": '{"schema":1,"packages":[]}\n',
      "conductor-state.json": '{"schema":1,"runs":[]}\n',
      "stable.json": '{"schema":1,"validation":[]}\n',
      "active-generation.json": '{"generation":"generation-1"}\n',
    }).map(([name, value]) => [path.join(metadata, name), Buffer.from(value)]),
  );
  const isDirectory = (directory) =>
    directory === root ||
    [...files.keys()].some((file) => file.startsWith(`${directory}${path.sep}`));
  const readDir = async (directory) => {
    if (!isDirectory(directory)) throw Object.assign(new Error("missing"), { code: "ENOENT" });
    const children = new Map();
    for (const file of files.keys()) {
      if (!file.startsWith(`${directory}${path.sep}`)) continue;
      const name = file.slice(directory.length + 1).split(path.sep)[0];
      const child = path.join(directory, name);
      children.set(name, {
        name,
        isDirectory: () => isDirectory(child),
        isFile: () => files.has(child),
      });
    }
    return [...children.values()];
  };
  const readFile = async (file, encoding) => {
    const bytes = files.get(file);
    if (!bytes) throw Object.assign(new Error(`missing ${file}`), { code: "ENOENT" });
    return encoding ? bytes.toString(encoding) : Buffer.from(bytes);
  };
  const inspect = async (file) => {
    const info = {
      mtime: new Date("2026-12-29T00:00:00.000Z"),
      isSymbolicLink: () => false,
      isDirectory: () => isDirectory(file),
      isFile: () => files.has(file),
    };
    if (files.has(file)) return { ...info, size: files.get(file).length };
    if (isDirectory(file)) return { ...info, size: 0 };
    throw Object.assign(new Error(`missing ${file}`), { code: "ENOENT" });
  };
  const readMetadata = async (file, { required = [] } = {}) => {
    const value = JSON.parse(await readFile(file, "utf8"));
    for (const key of required)
      if (!Object.hasOwn(value, key)) throw new Error(`missing metadata field ${key}`);
    return value;
  };
  const writeMetadata = async (file, value, { required = [] } = {}) => {
    for (const key of required)
      if (!Object.hasOwn(value, key)) throw new Error(`missing metadata field ${key}`);
    files.set(file, Buffer.from(`${JSON.stringify(value, null, 2)}\n`));
  };
  return {
    files,
    readDir,
    readFile,
    inspect,
    readMetadata,
    writeMetadata,
    createReadStream: (file) => Readable.from([files.get(file)]),
    remove: async (file) => files.delete(file),
    exists: async (file) => files.has(file),
  };
}
