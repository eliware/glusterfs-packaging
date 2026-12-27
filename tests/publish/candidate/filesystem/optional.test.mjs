import { expect, jest, test } from "@jest/globals";
import copyOptionalCandidateFile from "../../../../src/publish/candidate/filesystem/optional.mjs";

test("copies an existing optional file", async () => {
  const makeDirectory = jest.fn(async () => {});
  const copy = jest.fn(async () => {});
  await copyOptionalCandidateFile({
    source: "/source/validation.json",
    destination: "/target/validation.json",
    exists: async () => true,
    lstat: async () => ({ isDirectory: () => false }),
    makeDirectory,
    copy,
  });
  expect(makeDirectory).toHaveBeenCalledWith("/target", { recursive: true });
  expect(copy).toHaveBeenCalledWith("/source/validation.json", "/target/validation.json", {
    recursive: false,
  });
});

test("skips missing or empty optional paths and copies directories", async () => {
  const copy = jest.fn(async () => {});
  const dependencies = {
    destination: "/target/assets",
    exists: async () => true,
    lstat: async () => ({ isDirectory: () => true }),
    makeDirectory: jest.fn(async () => {}),
    copy,
  };
  await copyOptionalCandidateFile({ ...dependencies, source: "" });
  await copyOptionalCandidateFile({
    ...dependencies,
    source: "/missing",
    exists: async () => false,
  });
  await copyOptionalCandidateFile({ ...dependencies, source: "/source/assets" });
  expect(copy).toHaveBeenCalledTimes(1);
  expect(copy).toHaveBeenCalledWith("/source/assets", "/target/assets", { recursive: true });
});
