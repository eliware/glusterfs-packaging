import { expect, test } from "@jest/globals";
import parseDockerHubCredentials from "../../../src/docker-hub/auth/credentials.mjs";

test("coordinates Docker config parsing, registry selection, and auth decoding", () => {
  const contents = JSON.stringify({
    auths: { "registry-1.docker.io": { auth: Buffer.from("user:pass").toString("base64") } },
  });
  expect(parseDockerHubCredentials(contents)).toEqual({
    config: JSON.parse(contents),
    credentials: { username: "user", password: "pass" },
  });
});
