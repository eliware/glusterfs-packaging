import { expect, jest, test } from "@jest/globals";
import loadPackageCandidateInputs from "../../../src/publish/package-candidate/inputs.mjs";

test("discovers package directories and loads candidate result data", async () => {
  const has = jest.fn(async (directory) => directory.endsWith("/rpm"));
  const read = jest.fn(async () => JSON.stringify({ package_format: "rpm", version: "27.0.0" }));
  await expect(
    loadPackageCandidateInputs({
      mode: "stable",
      candidate: "v1",
      candidateRoot: "/candidate",
      has,
      read,
    }),
  ).resolves.toMatchObject({
    hasRpm: true,
    hasDeb: false,
    packageFormat: "rpm",
    result: { version: "27.0.0" },
  });
  expect(read).toHaveBeenCalledWith("/candidate/result.json", "utf8");
});

test("uses format defaults when result data is absent and rejects empty candidates", async () => {
  await expect(
    loadPackageCandidateInputs({
      mode: "preview",
      candidate: "v1",
      candidateRoot: "/candidate",
      has: async (dir) => dir.endsWith("/deb"),
      read: async () => "bad",
    }),
  ).resolves.toMatchObject({ packageFormat: "deb", result: {} });
  await expect(
    loadPackageCandidateInputs({
      mode: "stable",
      candidate: "v1",
      candidateRoot: "/candidate",
      has: async () => false,
      read: async () => "{}",
    }),
  ).rejects.toThrow("candidate has no packages");
  await expect(
    loadPackageCandidateInputs({
      candidateRoot: "/candidate",
      has: async () => false,
      read: async () => "{}",
    }),
  ).rejects.toThrow("usage:");
});
