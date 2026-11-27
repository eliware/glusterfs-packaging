import { test, expect, jest } from "@jest/globals";

const fs = { readFile: jest.fn(async () => "") };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: parseEnvFile } = await import("../../src/lib/parse-env-file.mjs");

test("parses assignments and strips matching quotes", async () => {
  fs.readFile.mockResolvedValueOnce(
    [
      "# release settings",
      "",
      "VERSION= 11.2",
      'QUOTED="stable channel"',
      "SINGLE='preview'",
      "INVALID LINE",
      "_UNDERSCORE=value",
    ].join("\r\n"),
  );

  await expect(parseEnvFile("/release.env")).resolves.toEqual({
    VERSION: "11.2",
    QUOTED: "stable channel",
    SINGLE: "preview",
    _UNDERSCORE: "value",
  });
  expect(fs.readFile).toHaveBeenCalledWith("/release.env", "utf8");
});

test("keeps unmatched quotes and values that contain equals signs", async () => {
  fs.readFile.mockResolvedValueOnce('UNMATCHED="value\nTOKEN=a=b=c');
  await expect(parseEnvFile("/release.env")).resolves.toEqual({
    UNMATCHED: '"value',
    TOKEN: "a=b=c",
  });
});
