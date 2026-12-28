import { expect, jest, test } from "@jest/globals";
import verifyPackageSourceRevision from "../../../src/conductor/workflow/revision.mjs";

test("verifies the checked out conductor revision", async () => {
  const execute = jest.fn(async () => ({ stdout: "abc123\n" }));
  await expect(
    verifyPackageSourceRevision({ sourceRoot: "/source", conductorRevision: "abc123", execute }),
  ).resolves.toBe("abc123");
  await expect(
    verifyPackageSourceRevision({ sourceRoot: "/source", conductorRevision: "other", execute }),
  ).rejects.toThrow("does not match the request");
});
