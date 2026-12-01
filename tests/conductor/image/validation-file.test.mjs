import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import withImageValidationFile from "../../../src/conductor/image/validation-file.mjs";

test("writes the container validation file and removes its temporary directory", async () => {
  const tempDir = jest.fn(async () => "/tmp/image-validation");
  const writeFile = jest.fn(async () => {});
  const removePath = jest.fn(async () => {});
  const run = jest.fn(async (file) => file);
  await expect(
    withImageValidationFile({
      containerValidation: { status: "passed" },
      tempDir,
      writeFile,
      removePath,
      run,
    }),
  ).resolves.toBe(path.join("/tmp/image-validation", "container-validation.json"));
  expect(writeFile).toHaveBeenCalledWith(
    path.join("/tmp/image-validation", "container-validation.json"),
    '{\n  "status": "passed"\n}\n',
  );
  expect(removePath).toHaveBeenCalledWith("/tmp/image-validation", {
    recursive: true,
    force: true,
  });
});

test("removes the temporary directory when publication fails", async () => {
  const removePath = jest.fn(async () => {});
  await expect(
    withImageValidationFile({
      containerValidation: {},
      tempDir: jest.fn(async () => "/tmp/image-validation"),
      writeFile: jest.fn(async () => {}),
      removePath,
      run: jest.fn().mockRejectedValue(new Error("publication failed")),
    }),
  ).rejects.toThrow("publication failed");
  expect(removePath).toHaveBeenCalled();
});
