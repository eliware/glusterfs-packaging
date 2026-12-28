import { expect, jest, test } from "@jest/globals";
import cleanupPublication from "../../../src/conductor/cleanup/publication.mjs";

test("delegates publication cleanup options to the commit routine", async () => {
  const run = jest.fn(async () => {});
  await expect(
    cleanupPublication({
      repositoryCommitScript: "commit",
      dryRun: true,
      skipPublication: false,
      completedNoOp: false,
      completedSuccessfully: true,
      run,
      log: jest.fn(),
      notifyFailure: jest.fn(),
    }),
  ).resolves.toBe(true);
  expect(run).not.toHaveBeenCalled();
});
