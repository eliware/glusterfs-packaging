import { expect, jest, test } from "@jest/globals";
import preparePackageWorkflowOutput from "../../../src/conductor/workflow/output.mjs";

test("creates the output parent and resolves the build log path", async () => {
  const makeDirectory = jest.fn(async () => {});
  await expect(
    preparePackageWorkflowOutput({ outputRoot: "/output/packages", makeDirectory }),
  ).resolves.toBe("/output/packages.build.log");
  expect(makeDirectory).toHaveBeenCalledWith("/output", { recursive: true });
});
