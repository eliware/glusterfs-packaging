import { expect, test } from "@jest/globals";
import parseDockerHubCredentials from "../../../src/docker-hub/auth/credentials.mjs";

test("parses Docker config and decodes supported registry auth", () => {
  const contents = JSON.stringify({
    auths: {
      "registry-1.docker.io": { auth: Buffer.from("user:pass:with-colon").toString("base64") },
    },
  });
  expect(parseDockerHubCredentials(contents)).toEqual({
    config: JSON.parse(contents),
    credentials: { username: "user", password: "pass:with-colon" },
  });
});

test("returns no inline credential when the supported registry has no valid auth", () => {
  expect(
    parseDockerHubCredentials(JSON.stringify({ auths: { "docker.io": { auth: "OnBhc3M=" } } })),
  ).toEqual({
    config: { auths: { "docker.io": { auth: "OnBhc3M=" } } },
    credentials: null,
  });
});

test("returns no inline credential when the config has no auth entries", () => {
  expect(parseDockerHubCredentials("{}")).toEqual({ config: {}, credentials: null });
});

test("rejects malformed Docker config JSON", () => {
  expect(() => parseDockerHubCredentials("not-json")).toThrow();
});
