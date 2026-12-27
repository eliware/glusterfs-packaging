import { expect, jest, test } from "@jest/globals";
import readImagePublicationCredentials from "../../../src/publish/image/credentials.mjs";

test("reads a token file and defaults the registry user", async () => {
  const env = jest.fn((name) => ({ GHCR_TOKEN_FILE: "/secret/token" })[name]);
  const readFile = jest.fn(async () => "token-value\n");
  const run = jest.fn();
  await expect(readImagePublicationCredentials({ env, readFile, run })).resolves.toEqual({
    user: "eliware",
    token: "token-value",
  });
  expect(readFile).toHaveBeenCalledWith("/secret/token", "utf8");
  expect(run).not.toHaveBeenCalled();
});

test("uses GitHub credentials when no token file exists", async () => {
  const env = jest.fn((name) => ({ GHCR_USER: "custom-bot" })[name]);
  const run = jest.fn().mockResolvedValueOnce({ stdout: "github-token\n" });
  await expect(readImagePublicationCredentials({ env, run })).resolves.toEqual({
    user: "custom-bot",
    token: "github-token",
  });
  expect(run).toHaveBeenCalledTimes(1);
  expect(run).toHaveBeenCalledWith("gh", ["auth", "token"], {
    capture: true,
    sensitive: true,
  });
});

test("looks up the GitHub username when no user is configured", async () => {
  const env = jest.fn(() => "");
  const run = jest
    .fn()
    .mockResolvedValueOnce({ stdout: "release-bot\n" })
    .mockResolvedValueOnce({ stdout: "token\n" });
  await expect(readImagePublicationCredentials({ env, run })).resolves.toEqual({
    user: "release-bot",
    token: "token",
  });
  expect(run).toHaveBeenNthCalledWith(1, "gh", ["api", "user", "--jq", ".login"], {
    capture: true,
  });
});
