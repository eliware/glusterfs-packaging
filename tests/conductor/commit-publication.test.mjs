import { afterEach, expect, jest, test } from "@jest/globals";
import commitPublication from "../../src/conductor/commit-publication.mjs";

afterEach(() => {
  process.exitCode = 0;
});

const setup = (overrides = {}) => ({
  repositoryCommitScript: "/repo/commit.mjs",
  dryRun: false,
  skipPublication: false,
  completedNoOp: false,
  completedSuccessfully: true,
  run: jest.fn(async () => {}),
  log: jest.fn(),
  notifyFailure: jest.fn(async () => {}),
  ...overrides,
});

test("commits completed publication state", async () => {
  const input = setup({ announce: jest.fn() });
  await commitPublication(input);
  expect(input.run).toHaveBeenCalledWith("node", ["/repo/commit.mjs"], {
    stream: true,
    silent: true,
  });
  expect(input.announce).toHaveBeenCalledTimes(1);
  expect(input.log).toHaveBeenCalledWith("repository state committed and pushed");
});

test.each([
  { repositoryCommitScript: "" },
  { dryRun: true },
  { skipPublication: true },
  { completedSuccessfully: false },
])("skips ineligible publication state: %j", async (flags) => {
  const input = setup({ ...flags, announce: jest.fn() });
  await commitPublication(input);
  expect(input.run).not.toHaveBeenCalled();
  expect(input.announce).not.toHaveBeenCalled();
});

test("retries repository publication after a no-op run", async () => {
  const input = setup({ completedNoOp: true, completedSuccessfully: false });
  await commitPublication(input);
  expect(input.run).toHaveBeenCalled();
});

test("reports commit failures", async () => {
  const input = setup({
    announce: jest.fn(),
    run: async () => {
      throw new Error("push failed");
    },
  });
  await commitPublication(input);
  expect(input.notifyFailure).toHaveBeenCalledWith(
    "Repository commit/push failed",
    expect.any(Error),
  );
  expect(input.announce).not.toHaveBeenCalled();
  expect(process.exitCode).toBe(1);
});
