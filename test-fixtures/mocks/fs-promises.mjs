import path from "node:path";

export default function createFsPromisesMock(jest) {
  const files = new Map();
  const directories = new Set(["/"]);
  let temporaryId = 0;
  const normalize = (value) => path.posix.normalize(String(value).replaceAll("\\", "/"));
  const ensureDirectory = (value, recursive = false) => {
    const directory = normalize(value);
    if (directories.has(directory)) return;
    const parent = path.posix.dirname(directory);
    if (parent === directory) {
      directories.add(directory);
      return;
    }
    if (recursive) ensureDirectory(parent, true);
    else if (!directories.has(parent))
      throw Object.assign(new Error(`ENOENT: ${directory}`), { code: "ENOENT" });
    directories.add(directory);
  };
  const readFile = async (file, encoding) => {
    const key = normalize(file);
    if (!files.has(key)) throw Object.assign(new Error(`ENOENT: ${key}`), { code: "ENOENT" });
    const value = files.get(key);
    return encoding ? value.toString(encoding) : Buffer.from(value);
  };
  const writeFile = async (file, contents) => {
    const key = normalize(file);
    if (!directories.has(path.posix.dirname(key)))
      throw Object.assign(new Error(`ENOENT: ${key}`), { code: "ENOENT" });
    files.set(
      key,
      Buffer.isBuffer(contents) ? Buffer.from(contents) : Buffer.from(String(contents)),
    );
  };
  const api = {
    access: jest.fn(async (file) => {
      if (!files.has(normalize(file)) && !directories.has(normalize(file)))
        throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
    }),
    appendFile: jest.fn(async (file, value) => {
      const key = normalize(file);
      files.set(key, Buffer.concat([files.get(key) || Buffer.alloc(0), Buffer.from(value)]));
    }),
    copyFile: jest.fn(async (from, to) => writeFile(to, await readFile(from))),
    mkdir: jest.fn(async (directory, options = {}) =>
      ensureDirectory(directory, options.recursive),
    ),
    mkdtemp: jest.fn(async (prefix) => {
      const directory = `${normalize(prefix)}${temporaryId++}`;
      ensureDirectory(directory, true);
      return directory;
    }),
    readFile: jest.fn(readFile),
    readdir: jest.fn(async (directory, options = {}) => {
      const parent = normalize(directory);
      if (!directories.has(parent))
        throw Object.assign(new Error(`ENOENT: ${parent}`), { code: "ENOENT" });
      const children = new Map();
      for (const name of [...directories].filter((item) => path.posix.dirname(item) === parent))
        children.set(path.posix.basename(name), true);
      for (const name of files.keys())
        if (path.posix.dirname(name) === parent) children.set(path.posix.basename(name), false);
      const names = [...children.keys()];
      return options.withFileTypes
        ? names.map((name) => ({
            name,
            isDirectory: () => children.get(name),
            isFile: () => !children.get(name),
          }))
        : names;
    }),
    rm: jest.fn(async (target, options = {}) => {
      const key = normalize(target);
      if (files.delete(key)) return;
      if (!directories.has(key)) {
        if (options.force) return;
        throw Object.assign(new Error(`ENOENT: ${key}`), { code: "ENOENT" });
      }
      const nestedFiles = [...files.keys()].filter((name) => name.startsWith(`${key}/`));
      const nestedDirectories = [...directories].filter((name) => name.startsWith(`${key}/`));
      if (!options.recursive && (nestedFiles.length || nestedDirectories.length))
        throw Object.assign(new Error("EISDIR"), { code: "EISDIR" });
      for (const name of nestedFiles) files.delete(name);
      for (const name of nestedDirectories) directories.delete(name);
      directories.delete(key);
    }),
    writeFile: jest.fn(writeFile),
    unlink: jest.fn(async (file) => {
      if (!files.delete(normalize(file)))
        throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
    }),
    rename: jest.fn(async (from, to) => {
      const old = normalize(from);
      const next = normalize(to);
      if (!files.has(old)) throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      files.set(next, files.get(old));
      files.delete(old);
    }),
    stat: jest.fn(async (file) => {
      const key = normalize(file);
      if (!files.has(key) && !directories.has(key))
        throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      return {
        size: files.get(key)?.length ?? 0,
        mtimeMs: 0,
        isDirectory: () => directories.has(key),
        isFile: () => files.has(key),
      };
    }),
    symlink: jest.fn(async (target, link) => {
      files.set(normalize(link), Buffer.from(target));
    }),
    lstat: jest.fn(async (file) => api.stat(file)),
    open: jest.fn(async (file) => ({
      writeFile: async (value) => writeFile(file, value),
      sync: async () => {},
      close: async () => {},
    })),
  };
  return { api, files, directories, normalize };
}
