import { expect, jest, test } from "@jest/globals";
import createCandidateBuilder from "../../../src/package-build/candidate/builder.mjs";

test("runs the builder with the configured runtime", async () => {
  const runInteractive = jest.fn();
  const build = createCandidateBuilder({
    runInteractive,
    docker: "docker",
    repoRoot: "/repo",
    buildLog: "/log",
  });
  await build(["image"], { logFile: "/other" });
  expect(runInteractive).toHaveBeenCalledWith(
    "docker",
    ["run", "--rm", "--entrypoint", "/host-node", "image"],
    { cwd: "/repo", logFile: "/other" },
  );
});
