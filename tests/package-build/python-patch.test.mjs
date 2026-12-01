import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import applyPythonPatch from "../../src/package-build/python-patch.mjs";

const setup = (source = "sys.version[[:3]]", overrides = {}) => ({
  root: "/repo",
  sourceDir: "/source",
  readEnv: jest.fn((_name, fallback) => fallback),
  has: jest.fn(async (file) => file.endsWith(".patch") || file.endsWith("python.m4")),
  read: jest.fn(async () => source),
  execute: jest.fn(async () => {}),
  executeInteractive: jest.fn(async () => {}),
  ...overrides,
});

test("checks and applies the Python compatibility patch", async () => {
  const input = setup();
  await applyPythonPatch(input);
  expect(input.execute).toHaveBeenCalledWith("git", [
    "-C",
    "/source",
    "apply",
    "--check",
    path.join("/repo", "patches/python312-version-detection.patch"),
  ]);
  expect(input.executeInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/source",
    "apply",
    path.join("/repo", "patches/python312-version-detection.patch"),
  ]);
});

test("skips the patch when disabled, missing, or already applied", async () => {
  const disabled = setup("sys.version[[:3]]", {
    readEnv: (_name, fallback) => (fallback === "1" ? "0" : fallback),
  });
  await applyPythonPatch(disabled);
  const missing = setup("sys.version[[:3]]", { has: async () => false });
  await applyPythonPatch(missing);
  const applied = setup("sys.version[[:4]]");
  await applyPythonPatch(applied);
  const missingTarget = setup(null, { has: jest.fn(async (file) => file.endsWith(".patch")) });
  await applyPythonPatch(missingTarget);
  expect(disabled.execute).not.toHaveBeenCalled();
  expect(missing.read).not.toHaveBeenCalled();
  expect(applied.execute).not.toHaveBeenCalled();
  expect(missingTarget.read).not.toHaveBeenCalled();
});

test("rejects unexpected Python macro contents", async () => {
  await expect(applyPythonPatch(setup("unrecognized source"))).rejects.toThrow(
    `patch target has unexpected contents: ${path.join("/source", "contrib/aclocal/python.m4")}`,
  );
});
