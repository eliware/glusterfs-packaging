import { expect as builderExpect, jest as builderJest, test as builderTest } from "@jest/globals";
import createCandidateBuilder from "../../../src/package-build/candidate/builder.mjs";

builderTest("runs the builder with the configured runtime", async () => {
  const runInteractive = builderJest.fn();
  const build = createCandidateBuilder({
    runInteractive,
    docker: "docker",
    repoRoot: "/repo",
    buildLog: "/log",
  });
  await build(["image"], { logFile: "/other" });
  builderExpect(runInteractive).toHaveBeenCalledWith(
    "docker",
    ["run", "--rm", "--entrypoint", "/host-node", "image"],
    { cwd: "/repo", logFile: "/other" },
  );
});
