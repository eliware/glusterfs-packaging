import { expect, jest, test } from "@jest/globals";
import retryBackupOperation from "../../src/backup/retry.mjs";

test("retries a failed command and logs its wait", async () => {
  const run = jest.fn().mockRejectedValueOnce(new Error("temporary")).mockResolvedValue("done");
  const errorLog = jest.fn();
  await expect(
    retryBackupOperation({
      label: "local rsync",
      command: "rsync",
      args: [],
      run,
      attempts: 2,
      sleep: jest.fn(),
      errorLog,
    }),
  ).resolves.toBe("done");
  expect(errorLog).toHaveBeenCalledWith("[repo-backup] retry local rsync attempt=1/2 wait=5s");
});

test("throws the last error after all attempts fail", async () => {
  const failure = new Error("offline");
  await expect(
    retryBackupOperation({
      label: "remote rsync",
      command: "rsync",
      args: [],
      run: jest.fn().mockRejectedValue(failure),
      attempts: 1,
      sleep: jest.fn(),
      errorLog: jest.fn(),
    }),
  ).rejects.toBe(failure);
});
