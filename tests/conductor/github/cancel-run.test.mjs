import { expect, jest, test } from "@jest/globals";
import createRunCancellation from "../../../src/conductor/github/cancel-run.mjs";

test("cancels active runs and ignores completed runs and cancellation errors", async () => {
  const request = jest.fn().mockRejectedValue(new Error("cancel denied"));
  const cancel = createRunCancellation({
    request,
    repository: "eliware/repo",
    api: "https://api.github.com",
  });
  cancel({ id: 123, status: "in_progress" });
  cancel({ id: 124, status: "completed" });
  await Promise.resolve();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(
    "https://api.github.com/repos/eliware/repo/actions/runs/123/cancel",
    { method: "POST" },
  );
});
