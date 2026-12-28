import { expect, jest, test } from "@jest/globals";
import verifyRpmPackages from "../../../../src/sign/repository/packages/verify.mjs";

test("accepts valid signatures and rejects invalid signatures", async () => {
  const execute = jest.fn(async () => ({ stdout: "Signature: OK", stderr: "" }));
  await expect(
    verifyRpmPackages({ rpmFiles: ["pkg.rpm"], versionDir: "/version", execute }),
  ).resolves.toBeUndefined();
  await expect(
    verifyRpmPackages({
      rpmFiles: ["pkg.rpm"],
      versionDir: "/version",
      execute: jest.fn(async () => ({ stdout: "Signature: BAD", stderr: "" })),
    }),
  ).rejects.toThrow("RPM signature missing or invalid: pkg.rpm");
});
