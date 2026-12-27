import { test, expect } from "@jest/globals";
import extractCandidateArchive from "../../../src/conductor/package/extract-candidate-archive.mjs";

function storage() {
  const files = new Map();
  const dirs = new Set();
  const mkdir = async (directory) => dirs.add(directory);
  const readFile = async (file) => {
    if (!files.has(file)) throw Object.assign(new Error("missing"), { code: "ENOENT" });
    return files.get(file);
  };
  const writeFile = async (file, data, options = {}) => {
    if (options.flag === "wx" && files.has(file))
      throw Object.assign(new Error("exists"), { code: "EEXIST" });
    files.set(file, Buffer.from(data));
  };
  const readdir = async (directory) => {
    if (!dirs.has(directory)) throw Object.assign(new Error("missing"), { code: "ENOENT" });
    const names = new Set();
    for (const file of files.keys()) {
      const relative = file.slice(directory.length + 1);
      if (relative && !relative.includes("/")) names.add(relative);
    }
    for (const dir of dirs) {
      const relative = dir.slice(directory.length + 1);
      if (relative && !relative.includes("/")) names.add(relative);
    }
    return [...names].map((name) => ({
      name,
      isDirectory: () => dirs.has(`${directory}/${name}`),
      isFile: () => files.has(`${directory}/${name}`),
    }));
  };
  const nestedReaddir = async (directory) => {
    if (directory === `${root}/nested`) return [];
    return readdir(directory);
  };
  return { files, dirs, mkdir, readFile, writeFile, readdir: nestedReaddir };
}

const root = "/candidate";
const entries = [{ name: "bundle.json", data: Buffer.from("manifest") }];

test("writes verified files and reuses identical files after a restart", async () => {
  const io = storage();
  await extractCandidateArchive({ candidateDir: root, entries, ...io });
  await extractCandidateArchive({ candidateDir: root, entries, ...io });
  expect((await io.readFile(`${root}/bundle.json`)).toString()).toBe("manifest");
});

test("preserves prior validation and rejects unexpected or changed files", async () => {
  const io = storage();
  io.dirs.add(root);
  io.files.set(`${root}/validation.json`, Buffer.from("old result"));
  await extractCandidateArchive({ candidateDir: root, entries, ...io });
  io.files.set(`${root}/extra`, Buffer.from("extra"));
  await expect(extractCandidateArchive({ candidateDir: root, entries, ...io })).rejects.toThrow(
    "unverified file",
  );
  io.files.delete(`${root}/extra`);
  io.files.set(`${root}/bundle.json`, Buffer.from("changed"));
  await expect(extractCandidateArchive({ candidateDir: root, entries, ...io })).rejects.toThrow(
    "does not match the verified bundle",
  );
});

test("supports text readers for existing files", async () => {
  const io = storage();
  io.dirs.add(root);
  io.files.set(`${root}/bundle.json`, Buffer.from("manifest"));
  await extractCandidateArchive({
    candidateDir: root,
    entries,
    ...io,
    readFile: async (file) => (await io.readFile(file)).toString(),
  });
});

test("propagates read errors while checking saved candidate files", async () => {
  const denied = Object.assign(new Error("storage denied"), { code: "EACCES" });
  const io = storage();
  await expect(
    extractCandidateArchive({
      candidateDir: root,
      entries,
      ...io,
      readFile: async () => {
        throw denied;
      },
      readdir: async () => [],
    }),
  ).rejects.toThrow("storage denied");
});
