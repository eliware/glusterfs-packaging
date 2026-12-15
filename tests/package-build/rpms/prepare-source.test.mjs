import { jest, test, expect } from "@jest/globals";
import prepareRpmSource from "../../../src/package-build/rpms/prepare-source.mjs";

const create = (overrides = {}) => {
  const calls = [];
  const exists = jest.fn(async () => true);
  const options = {
    config: { UPSTREAM_REPOSITORY: "https://example.test/glusterfs" },
    applyPatches: false,
    exists,
    packageVersionOverride: "1.2",
    patchFile: "/patches/python.patch",
    pythonMacroFile: "/source/python.m4",
    pythonPatchAction: jest.fn(() => "skip"),
    readFile: jest.fn(async () => "macro contents"),
    rm: jest.fn(async (...args) => calls.push(["rm", ...args])),
    run: jest.fn(async () => ({ stdout: "same" })),
    runInteractive: jest.fn(async (...args) => calls.push(["run", ...args])),
    sourceDir: "/source",
    sourceMainDir: "",
    sourceRef: "v1.2",
    writeFile: jest.fn(async (...args) => calls.push(["write", ...args])),
    ...overrides,
  };
  return { calls, options };
};

test("prepares a source worktree and writes a stable package version", async () => {
  const { calls, options } = create({ sourceMainDir: "/main" });
  options.exists.mockImplementation(async (file) => !String(file).endsWith(".git"));
  options.applyPatches = true;
  options.pythonPatchAction.mockReturnValue("apply");
  await prepareRpmSource(options);
  expect(
    calls.some(
      ([kind, command, args]) => kind === "run" && command === "git" && args.includes("worktree"),
    ),
  ).toBe(true);
  expect(options.writeFile).toHaveBeenCalledWith("/source/VERSION", "v1.2-0\n");
});

test("updates an existing source checkout and handles rolling versions", async () => {
  const { options } = create({
    packageVersionOverride: "2026.11.27-0.gitabc123",
    sourceMainDir: "/main",
  });
  options.exists.mockResolvedValue(true);
  options.run.mockResolvedValueOnce({ stdout: "old" }).mockResolvedValueOnce({ stdout: "new" });
  await prepareRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("git", ["-C", "/source", "clean", "-fdx"]);
  expect(options.writeFile).toHaveBeenCalledWith("/source/VERSION", "v2026.11.27-0-gabc123\n");
});

test("clones a missing source and removes an unpinned version file", async () => {
  const { options } = create({ packageVersionOverride: null });
  options.exists.mockResolvedValue(false);
  await prepareRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "clone",
    "--branch",
    "v1.2",
    "--depth",
    "1",
    "https://example.test/glusterfs",
    "/source",
  ]);
  expect(options.rm).toHaveBeenCalledWith("/source/VERSION", { force: true });
});

test("fetches the resolved source commit instead of a moving branch", async () => {
  const { options } = create({ sourceCommit: "abcdef123456" });
  options.exists.mockResolvedValue(false);
  await prepareRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "clone",
    "--filter=blob:none",
    "--no-tags",
    "--no-checkout",
    "https://example.test/glusterfs",
    "/source",
  ]);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/source",
    "fetch",
    "--depth",
    "1",
    "origin",
    "abcdef123456",
  ]);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/source",
    "checkout",
    "--detach",
    "FETCH_HEAD",
  ]);
});

test("updates a source checkout without changing its revision", async () => {
  const { options } = create({ packageVersionOverride: null });
  options.exists.mockResolvedValue(true);
  await prepareRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/source",
    "fetch",
    "--depth",
    "1",
    "origin",
    "v1.2",
  ]);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/source",
    "reset",
    "--hard",
    "FETCH_HEAD",
  ]);
});

test("rejects an unsupported package version and unexpected patch input", async () => {
  const invalidVersion = create({ packageVersionOverride: "invalid" });
  await expect(prepareRpmSource(invalidVersion.options)).rejects.toThrow(
    "unsupported RPM package version override",
  );
  const invalidPatch = create({ applyPatches: true });
  invalidPatch.options.pythonPatchAction.mockReturnValue("error");
  await expect(prepareRpmSource(invalidPatch.options)).rejects.toThrow(
    "patch target has unexpected contents",
  );
});

test("keeps a matching source worktree and skips absent patch targets", async () => {
  const { options } = create({ sourceMainDir: "/main", packageVersionOverride: "1.2.3" });
  options.exists.mockResolvedValue(true);
  await prepareRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/main",
    "fetch",
    "--prune",
    "origin",
    "v1.2",
  ]);
  expect(options.writeFile).toHaveBeenCalledWith("/source/VERSION", "v1.2.3-0\n");
});

test("adds a worktree when the main checkout exists but the source worktree does not", async () => {
  const { options } = create({
    sourceMainDir: "/main",
    packageVersionOverride: "2026.11.27-0.gitabc",
  });
  options.exists.mockImplementation(async (file) => file !== "/source/.git");
  await prepareRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/main",
    "worktree",
    "add",
    "--detach",
    "/source",
    "FETCH_HEAD",
  ]);
  expect(options.writeFile).toHaveBeenCalledWith("/source/VERSION", "v2026.11.27-0-gabc\n");
});

test("uses the staged checkout without fetching it again", async () => {
  const { options } = create({ sourceMainDir: "/main", sourcePrepared: true });
  options.exists.mockImplementation(async (file) => file !== "/source/.git");
  await prepareRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/main",
    "worktree",
    "add",
    "--detach",
    "/source",
    "HEAD",
  ]);
  expect(options.runInteractive).not.toHaveBeenCalledWith("git", expect.arrayContaining(["fetch"]));
});

test("wraps patch check failures with the patch path", async () => {
  const { options } = create({ applyPatches: true });
  options.pythonPatchAction.mockReturnValue("apply");
  options.run.mockRejectedValue(new Error("git rejected patch"));
  await expect(prepareRpmSource(options)).rejects.toThrow(
    "patch does not apply cleanly: /patches/python.patch",
  );
});

test("keeps an unpinned checkout and skips a missing Python macro target", async () => {
  const { options } = create({ packageVersionOverride: null, sourceRef: "" });
  options.applyPatches = true;
  options.exists.mockImplementation(async (file) => file !== options.pythonMacroFile);
  await prepareRpmSource(options);
  expect(options.runInteractive).not.toHaveBeenCalled();
  expect(options.pythonPatchAction).toHaveBeenCalledWith(null);
  expect(options.rm).toHaveBeenCalledWith("/source/VERSION", { force: true });
});
