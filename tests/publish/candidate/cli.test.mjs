import { afterEach, expect, jest, test } from "@jest/globals";

const publishCandidate = jest.fn(async () => {});
const readCandidateOptions = jest.fn(() => ({ candidate: "candidate" }));
const env = jest.fn();
jest.unstable_mockModule("../../../src/publish/candidate.mjs", () => ({
  default: publishCandidate,
}));
jest.unstable_mockModule("../../../src/publish/candidate/options.mjs", () => ({
  default: readCandidateOptions,
}));
jest.unstable_mockModule("../../../src/lib/env.mjs", () => ({ default: env }));
const { default: runCandidateCli } = await import("../../../src/publish/candidate/cli.mjs");
const originalArguments = [...process.argv];

afterEach(() => {
  process.argv = [...originalArguments];
  publishCandidate.mockClear();
  readCandidateOptions.mockReset().mockReturnValue({ candidate: "candidate" });
  env.mockClear();
});

test("parses command-line options and starts candidate publication", async () => {
  process.argv = ["node", "publish-candidate.mjs", "preview", "candidate", "rpm"];
  const options = { candidate: "candidate", mode: "preview" };
  readCandidateOptions.mockReturnValueOnce(options);
  await runCandidateCli();
  expect(readCandidateOptions).toHaveBeenCalledWith(process.argv, env);
  expect(publishCandidate).toHaveBeenCalledWith(options);
});
test("propagates command-line validation errors", async () => {
  const error = new Error("invalid arguments");
  readCandidateOptions.mockImplementationOnce(() => {
    throw error;
  });
  await expect(runCandidateCli()).rejects.toBe(error);
  expect(publishCandidate).not.toHaveBeenCalled();
});
