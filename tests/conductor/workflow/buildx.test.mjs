import { expect, jest, test } from "@jest/globals";
import runBuildx from "../../../src/conductor/workflow/buildx.mjs";

const create = (overrides = {}) => {
  const execute = jest.fn(async (_command, args) => {
    if (args[1] === "create" && overrides.createError) throw new Error("create failed");
    if (args[1] === "rm" && overrides.removeError) throw new Error("remove failed");
  });
  return {
    execute,
    input: {
      execute,
      builderName: "builder-1",
      createArguments: ["buildx", "create"],
      build: overrides.build || jest.fn(async () => "built"),
    },
  };
};

test("runs Buildx and removes the temporary builder", async () => {
  const state = create();
  await expect(runBuildx(state.input)).resolves.toBe("built");
  expect(state.execute.mock.calls.at(-1)).toEqual(["docker", ["buildx", "rm", "builder-1"]]);
});

test("skips cleanup after create failure", async () => {
  const state = create({ createError: true });
  await expect(runBuildx(state.input)).rejects.toThrow("create failed");
  expect(state.execute).not.toHaveBeenCalledWith("docker", ["buildx", "rm", "builder-1"]);
});

test("reports cleanup failures and preserves build failures", async () => {
  const cleanup = create({ removeError: true });
  await expect(runBuildx(cleanup.input)).rejects.toThrow("could not remove");
  const both = create({
    build: jest.fn(async () => {
      throw new Error("build failed");
    }),
    removeError: true,
  });
  await expect(runBuildx(both.input)).rejects.toMatchObject({
    message: "package build and Buildx cleanup both failed",
    errors: [expect.objectContaining({ message: "build failed" }), expect.any(Error)],
  });
});
