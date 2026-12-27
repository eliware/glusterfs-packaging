import { expect, jest, test } from "@jest/globals";
import copyCandidateRelease from "../../../../src/publish/candidate/filesystem/release.mjs";

test("replaces a release inside the candidate generation", async () => {
  const remove = jest.fn(async () => {});
  const makeDirectory = jest.fn(async () => {});
  const copy = jest.fn(async () => {});
  await expect(
    copyCandidateRelease({
      generationRoot: "/publish/generation",
      source: "/candidate",
      relativeTarget: "stable",
      remove,
      makeDirectory,
      copy,
    }),
  ).resolves.toBe("/publish/generation/stable");
  expect(remove).toHaveBeenCalledWith("/publish/generation/stable", {
    recursive: true,
    force: true,
  });
  expect(makeDirectory).toHaveBeenCalledWith("/publish/generation", { recursive: true });
  expect(copy).toHaveBeenCalledWith("/candidate", "/publish/generation/stable", {
    recursive: true,
  });
});
