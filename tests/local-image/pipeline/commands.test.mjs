import { expect, jest, test } from "@jest/globals";
import createImagePipelineCommands from "../../../src/local-image/pipeline/commands.mjs";

test("adds build log options to run and interactive commands", () => {
  const execute = jest.fn();
  const executeInteractive = jest.fn();
  const commands = createImagePipelineCommands({
    execute,
    executeInteractive,
    buildLog: "/build.log",
  });
  commands.loggedRun("docker", ["build"], { cwd: "/repo" });
  commands.loggedInteractive("node", ["publish"], { cwd: "/repo" });
  commands.loggedRun("docker", ["inspect"]);
  commands.loggedRun("git", ["status"], { capture: true });
  commands.loggedInteractive("node", ["report"]);
  expect(execute).toHaveBeenCalledWith(
    "docker",
    ["build"],
    expect.objectContaining({
      cwd: "/repo",
      stream: true,
      captureStream: false,
      logFile: "/build.log",
      silent: true,
    }),
  );
  expect(execute).toHaveBeenCalledWith(
    "git",
    ["status"],
    expect.objectContaining({
      capture: true,
      stream: true,
      captureStream: false,
      logFile: "/build.log",
    }),
  );
  expect(executeInteractive).toHaveBeenCalledWith(
    "node",
    ["publish"],
    expect.objectContaining({ cwd: "/repo", logFile: "/build.log", silent: true }),
  );
});
