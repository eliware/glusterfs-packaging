import { test, expect, jest } from "@jest/globals";
import { resolveBaseImageDigests } from "../src/base-image-inputs.mjs";

test("returns no digests when the public resolver receives no images", async () => {
  const run = jest.fn();
  await expect(
    resolveBaseImageDigests(
      {},
      {
        run,
        retryUpstream: async (_label, operation) => operation(),
        dockerAuthFile: () => "auth.json",
        isDockerHubReference: () => false,
      },
    ),
  ).resolves.toEqual({});
  expect(run).not.toHaveBeenCalled();
});
