import { expect, jest, test } from "@jest/globals";
import applyPatch from "../../src/package-build/patch.mjs";

const setup = (action) => ({
  sourceDir: "/source",
  patchFile: "/patch",
  pythonMacroFile: "/macro",
  has: async () => true,
  read: async () => "macro",
  execute: jest.fn(),
  executeInteractive: jest.fn(),
  actionFor: () => action,
});

test("checks the patch before applying it", async () => {
  const input = setup("apply");
  await applyPatch(input);
  expect(input.execute).toHaveBeenCalledWith("git", [
    "-C",
    "/source",
    "apply",
    "--check",
    "/patch",
  ]);
  expect(input.executeInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/source",
    "apply",
    "/patch",
  ]);
});

test("rejects unexpected targets and skips unchanged targets", async () => {
  await expect(applyPatch(setup("error"))).rejects.toThrow(
    "patch target has unexpected contents: /macro",
  );
  const input = setup("skip");
  await applyPatch(input);
  expect(input.execute).not.toHaveBeenCalled();
});
