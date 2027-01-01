import { test, expect } from "@jest/globals";
import command from "../../../../src/conductor/package/jobs/command.mjs";
test("runs the restricted compiler in its own process group with the supplied log descriptor", () => {
  const env = { CHANNEL: "stable" };
  expect(command("/workspace/build", env, 8)).toEqual([
    "bash",
    ["/app/containers/restrict.sh", "bash", "/app/containers/build.sh"],
    { cwd: "/workspace/build", env, detached: true, stdio: ["ignore", 8, 8] },
  ]);
});
