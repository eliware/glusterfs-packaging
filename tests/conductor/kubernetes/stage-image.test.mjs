import { expect, jest, test } from "@jest/globals";
import stage from "../../../src/conductor/kubernetes/stage-image.mjs";
const repo = "registry.example:5000/smoke";
const input = {
  image: "test:1",
  requestId: "id",
  environment: { CONDUCTOR_SMOKE_REGISTRY_REPOSITORY: repo },
};
test("resolves the package target by digest", async () => {
  await expect(
    stage({ ...input, repoDir: "/repo" }, async () => ({ stdout: "pinned\n" })),
  ).resolves.toBe("pinned");
});
test.each(["", "ghcr.io/org/repo", "invalid"])(
  "rejects an invalid staging location %s",
  async (value) => {
    await expect(
      stage({ ...input, environment: { CONDUCTOR_SMOKE_REGISTRY_REPOSITORY: value } }),
    ).rejects.toThrow("private");
  },
);
test("checks the staging digest and removes the temporary tag", async () => {
  const digest = repo + "@sha256:" + "b".repeat(64);
  const execute = jest.fn(async () => ({ stdout: JSON.stringify(["other", digest]) }));
  await expect(stage(input, execute)).resolves.toBe(digest);
  expect(execute).toHaveBeenLastCalledWith("docker", ["image", "rm", repo + ":id"]);
  await expect(stage(input, async () => ({ stdout: "[]" }))).rejects.toThrow("digest");
});

test("rejects an absent registry before any Docker request", async () => {
  await expect(stage({ ...input, environment: {} })).rejects.toThrow("private");
});
