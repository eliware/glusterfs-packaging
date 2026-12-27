import { expect, jest, test } from "@jest/globals";
import withCandidatePublicationLock from "../../../src/publish/candidate/lock.mjs";

test("releases the candidate publication lock after success", async () => {
  const release = jest.fn(async () => {});
  const publish = jest.fn(async () => "published");
  const acquireLock = jest.fn(async () => release);
  await expect(
    withCandidatePublicationLock({ publishRoot: "/publish", acquireLock, publish }),
  ).resolves.toBe("published");
  expect(acquireLock).toHaveBeenCalledWith("/publish");
  expect(release).toHaveBeenCalledTimes(1);
});

test("releases the candidate publication lock after failure", async () => {
  const release = jest.fn(async () => {});
  const error = new Error("publish failed");
  await expect(
    withCandidatePublicationLock({
      publishRoot: "/publish",
      acquireLock: async () => release,
      publish: async () => {
        throw error;
      },
    }),
  ).rejects.toBe(error);
  expect(release).toHaveBeenCalledTimes(1);
});
