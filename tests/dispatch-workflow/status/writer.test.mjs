import { expect, jest, test } from "@jest/globals";
import createWorkflowStatusWriter from "../../../src/dispatch-workflow/status/writer.mjs";

test("status writer skips absent paths and atomically replaces status files", async () => {
  const mkdir = jest.fn();
  const writeFile = jest.fn();
  const rename = jest.fn();
  const write = createWorkflowStatusWriter({
    dispatchId: "id",
    statusLabel: "lane",
    statusPath: "",
    statusDirectory: "",
    workflow: "build",
  });
  await write({ state: "queued" });
  const active = createWorkflowStatusWriter({
    dispatchId: "id",
    statusLabel: "lane",
    statusPath: "/status/id.json",
    statusDirectory: "/status",
    workflow: "build",
    mkdir,
    writeFile,
    rename,
  });
  await active({ state: "queued" });
  expect(JSON.parse(writeFile.mock.calls[0][1])).toMatchObject({
    dispatch_id: "id",
    state: "queued",
  });
  expect(rename).toHaveBeenCalledWith("/status/id.json.tmp", "/status/id.json");
});
