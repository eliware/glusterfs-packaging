import { expect, jest, test } from "@jest/globals";
const fs = { writeFile: jest.fn(), rename: jest.fn() };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: writeLocalStatus } = await import("../../src/conductor-status/write.mjs");

test("writes status through a temporary file", async () => {
  await writeLocalStatus({
    directory: "status",
    key: "lane",
    label: "Lane",
    stage: "build",
    runId: "run",
    status: "queued",
  });
  expect(fs.writeFile).toHaveBeenCalledWith(
    expect.stringMatching(/local-lane\.json\.tmp-[0-9a-f-]+$/),
    expect.stringContaining('"run_id": "run"'),
  );
  expect(fs.rename).toHaveBeenCalledTimes(1);
});
