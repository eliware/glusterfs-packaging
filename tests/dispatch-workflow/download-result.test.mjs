import { expect, jest, test } from "@jest/globals";
import downloadWorkflowResult from "../../src/dispatch-workflow/download-result.mjs";

jest.spyOn(console, "log").mockImplementation(() => {});

const setup = (file = "/tmp/result.json") => {
  const rm = jest.fn();
  return {
    args: {
      artifact: "result",
      mkdir: jest.fn(),
      readFile: jest.fn(async () => '{"ok":true}'),
      rm,
      run: jest.fn(async () => ({ stdout: file })),
      runGh: jest.fn(),
      runId: 7,
      tempDir: jest.fn(async () => "/tmp/run"),
      workflow: "build.yml",
    },
    rm,
  };
};

test("downloads, prints, and removes the temporary result folder", async () => {
  const { args, rm } = setup();
  await downloadWorkflowResult(args);
  expect(args.runGh).toHaveBeenCalled();
  expect(rm).toHaveBeenCalledWith("/tmp/run", { recursive: true, force: true });
});

test("removes the temporary folder when the workflow has no result file", async () => {
  const { args, rm } = setup("");
  await expect(downloadWorkflowResult(args)).rejects.toThrow("did not provide result.json");
  expect(rm).toHaveBeenCalledTimes(1);
});
