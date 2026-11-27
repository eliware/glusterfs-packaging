import { expect, jest, test } from "@jest/globals";
import readWorkflowLogLines from "../../src/dispatch-workflow/local-log-lines.mjs";

test("log reader counts matching lines and returns zero for missing data", async () => {
  const readdir = jest.fn(async () => ["run-1-lane.log", "run-2-lane.log"]);
  const readFile = jest.fn(async () => "one\n\ntwo\n");
  const args = { candidateId: "lane", logDirectory: "/logs", readFile, readdir, runId: "run-1" };
  await expect(readWorkflowLogLines(args)).resolves.toBe(2);
  await expect(readWorkflowLogLines({ ...args, logDirectory: "" })).resolves.toBe(0);
  readdir.mockResolvedValueOnce(["other.log"]);
  await expect(readWorkflowLogLines(args)).resolves.toBe(0);
  readdir.mockRejectedValueOnce(new Error("unavailable"));
  await expect(readWorkflowLogLines(args)).resolves.toBe(0);
  readFile.mockResolvedValueOnce("");
  await expect(readWorkflowLogLines(args)).resolves.toBe(0);
});
