import { expect, jest, test } from "@jest/globals";
import writeCandidateGenerationRecord from "../../../../src/publish/candidate/filesystem/generation-record.mjs";

test("writes a versioned generation record", async () => {
  const makeDirectory = jest.fn(async () => {});
  const write = jest.fn(async () => {});
  await writeCandidateGenerationRecord({
    generationRoot: "/publish/generation",
    candidate: "candidate-1",
    generation: "generation-1",
    mode: "preview",
    version: "1.2",
    makeDirectory,
    write,
  });
  expect(makeDirectory).toHaveBeenCalledWith("/publish/generation", { recursive: true });
  expect(write).toHaveBeenCalledWith(
    "/publish/generation/generation.json",
    expect.stringContaining('"generation": "generation-1"'),
  );
});
