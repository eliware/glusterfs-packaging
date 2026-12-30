import { expect, test, jest } from "@jest/globals";
const mkdir = jest.fn();
jest.unstable_mockModule("node:fs/promises", () => ({
  mkdir,
  writeFile: jest.fn(),
  copyFile: jest.fn(),
  readFile: jest.fn(),
}));
const { default: stage } =
  await import("../../../../src/publish/package-candidate/snapshot/stage.mjs");
test("stops before staging packages when the proof fails", async () => {
  await expect(
    stage({
      scratch: "/scratch",
      rpm: true,
      files: { get: () => ({ data: "proof" }) },
      run: async () => {
        throw new Error("bad signature");
      },
    }),
  ).rejects.toThrow("bad signature");
  expect(mkdir).not.toHaveBeenCalled();
});
