import { expect, jest, test } from "@jest/globals";
import readPackageValidation from "../../../../src/conductor/write/package/validation.mjs";

test("reads a package validation record", async () => {
  const readFile = jest.fn(async () => '{"status":"passed"}');
  await expect(
    readPackageValidation({ validationFile: "/validation.json", readFile }),
  ).resolves.toEqual({ status: "passed" });
  expect(readFile).toHaveBeenCalledWith("/validation.json", "utf8");
});

test("returns no validation record when the file cannot be read or parsed", async () => {
  await expect(
    readPackageValidation({
      validationFile: "/missing.json",
      readFile: async () => {
        throw new Error("missing");
      },
    }),
  ).resolves.toBeNull();
  await expect(
    readPackageValidation({ validationFile: "/bad.json", readFile: async () => "invalid" }),
  ).resolves.toBeNull();
});
