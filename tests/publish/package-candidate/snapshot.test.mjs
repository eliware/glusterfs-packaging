import { test, expect, jest, afterEach } from "@jest/globals";
import path from "node:path";
import fixture from "../../../test-fixtures/publication.mjs";
const workspaceRoot = "/work";
const data = new Map();
let linked = "";
const readFile = async (file, encoding) => (encoding ? data.get(file).toString() : data.get(file));
const readdir = async (dir) => {
  const names = [...data.keys()]
    .filter((k) => k.startsWith(dir + "/"))
    .map((k) => k.slice(dir.length + 1).split("/")[0]);
  return [...new Set(names)].map((name) => ({
    name,
    isSymbolicLink: () => name === linked,
    isDirectory: () => !data.has(dir + "/" + name),
    isFile: () => true,
  }));
};
jest.unstable_mockModule("node:fs/promises", () => ({
  readFile,
  readdir,
  appendFile: jest.fn(),
  rm: jest.fn(),
  mkdir: jest.fn(),
  mkdtemp: async () => "/scratch",
  writeFile: async (file, bytes) => data.set(file, bytes),
  copyFile: async (file, target) => data.set(target, data.get(file)),
  lstat: async (file) => ({ isDirectory: () => true, nlink: file === linked ? 2 : 1 }),
  access: async (file) => {
    if (!data.has(file) && !(await readdir(file)).length) throw new Error("absent");
  },
}));
const { default: snapshot } = await import("../../../src/publish/package-candidate/snapshot.mjs");
const { default: publishCandidate } = await import("../../../src/publish/package-candidate.mjs");
const { default: prepare } = await import("../../../src/conductor/prepare-lane/package.mjs");
afterEach(() => {
  delete process.env.PACKAGE_PROOF_HASH;
  data.clear();
  linked = "";
});
async function setup(distribution) {
  const input = fixture(distribution);
  const root = path.join(workspaceRoot, "1234", input.lane.id);
  for (const file of input.files.values()) data.set(path.join(root, file.name), file.data);
  return { ...input, root, run: jest.fn(async () => ({ stdout: "test" })), publish: jest.fn() };
}
for (const distribution of ["debian", "epel10"]) {
  test("recovers the original signed " + distribution + " candidate without writes", async () => {
    const input = await setup(distribution);
    const { pending, lane, run } = input;
    const writeFile = jest.fn();
    const options = {
      workspaceRoot,
      lane,
      previousCheckpoint: { package_candidate: pending },
      run,
      readFile,
      writeFile,
      exists: async () => true,
      publishedPackage: async () => null,
      log: jest.fn(),
      noRebuild: true,
    };
    const state = await prepare(options);
    expect(state.result).toEqual(pending.build);
    expect(writeFile).not.toHaveBeenCalled();
    pending.build.source_ref = "wrong";
    await expect(prepare(options)).rejects.toThrow("Stale");
  });
  test("publishes only the verified " + distribution + " tree", async () => {
    const input = await setup(distribution);
    const executeInteractive = jest.fn();
    await publishCandidate(input.mode, input.candidate, input.root, {
      run: input.run,
      executeInteractive,
      log: jest.fn(),
    });
    expect(executeInteractive).toHaveBeenCalledTimes(3);
    expect(input.run).toHaveBeenCalled();
    await snapshot({
      ...input,
      publish: async (folder) => {
        const tree = path.join(
          folder,
          distribution === "debian" ? "deb/debian/bookworm/amd64/11.2" : "rpm",
        );
        expect((await readdir(tree)).map((entry) => entry.name)).not.toContain("build.log");
        expect(await readFile(path.join(tree, input.pkg), "utf8")).toBe("test");
      },
    });
    process.env.PACKAGE_PROOF_HASH = "wrong";
    await expect(
      publishCandidate(input.mode, input.candidate, input.root, { executeInteractive }),
    ).rejects.toThrow();
    expect(executeInteractive).toHaveBeenCalledTimes(3);
    await expect(snapshot(input)).rejects.toThrow();
    expect(input.publish).not.toHaveBeenCalled();
  });
}
test("rejects links and stale proof before publication", async () => {
  const input = await setup("debian");
  const file = path.join(input.root, input.pkg);
  for (const value of [file, "pool"]) {
    linked = value;
    await expect(snapshot(input)).rejects.toThrow(/link/);
  }
  linked = "";
  input.run.mockRejectedValue(new Error("invalid signature"));
  await expect(snapshot(input)).rejects.toThrow("invalid signature");
  expect(input.publish).not.toHaveBeenCalled();
});
