import { afterEach, beforeEach, test, expect, jest } from "@jest/globals";

const fs = { readFile: jest.fn(async () => "{}") };
const execFileAsync = jest.fn(async () => ({ stdout: "{}" }));
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("../../../src/lib/values.mjs", () => ({ execFileAsync }));
const { default: readCredentials } =
  await import("../../../src/docker-hub/auth/read-credentials.mjs");
const originalUsername = process.env.DOCKERHUB_USERNAME;
const originalToken = process.env.DOCKERHUB_TOKEN;
const originalConfig = process.env.DOCKER_CONFIG;

beforeEach(() => {
  delete process.env.DOCKERHUB_USERNAME;
  delete process.env.DOCKERHUB_TOKEN;
  process.env.DOCKER_CONFIG = "/docker-config";
  fs.readFile.mockReset().mockResolvedValue("{}");
  execFileAsync.mockReset().mockResolvedValue({ stdout: "{}" });
});

afterEach(() => {
  if (originalUsername === undefined) delete process.env.DOCKERHUB_USERNAME;
  else process.env.DOCKERHUB_USERNAME = originalUsername;
  if (originalToken === undefined) delete process.env.DOCKERHUB_TOKEN;
  else process.env.DOCKERHUB_TOKEN = originalToken;
  if (originalConfig === undefined) delete process.env.DOCKER_CONFIG;
  else process.env.DOCKER_CONFIG = originalConfig;
});

test("uses the explicit Docker Hub credentials when both values exist", async () => {
  process.env.DOCKERHUB_USERNAME = "release-bot";
  process.env.DOCKERHUB_TOKEN = "secret-token";
  await expect(readCredentials()).resolves.toEqual({
    username: "release-bot",
    password: "secret-token",
  });
  expect(fs.readFile).not.toHaveBeenCalled();
});

test("returns null when the Docker configuration file cannot be read or parsed", async () => {
  fs.readFile.mockRejectedValueOnce(new Error("missing"));
  await expect(readCredentials()).resolves.toBeNull();
  fs.readFile.mockResolvedValueOnce("not-json");
  await expect(readCredentials()).resolves.toBeNull();
});

test("decodes authentication data for a supported Docker Hub registry", async () => {
  fs.readFile.mockResolvedValueOnce(
    JSON.stringify({
      auths: { "registry-1.docker.io": { auth: Buffer.from("user:pass").toString("base64") } },
    }),
  );
  await expect(readCredentials()).resolves.toEqual({ username: "user", password: "pass" });
});

test("ignores malformed authentication and credentials without a helper", async () => {
  fs.readFile.mockResolvedValueOnce(
    JSON.stringify({ auths: { "docker.io": { auth: Buffer.from(":pass").toString("base64") } } }),
  );
  await expect(readCredentials()).resolves.toBeNull();
  expect(execFileAsync).not.toHaveBeenCalled();
});

test("uses a registry credential helper when it returns a complete credential", async () => {
  fs.readFile.mockResolvedValueOnce(
    JSON.stringify({ credHelpers: { "https://index.docker.io/v1/": "desktop" } }),
  );
  execFileAsync.mockResolvedValueOnce({
    stdout: JSON.stringify({ Username: "helper-user", Secret: "helper-pass" }),
  });
  await expect(readCredentials()).resolves.toEqual({
    username: "helper-user",
    password: "helper-pass",
  });
  expect(execFileAsync).toHaveBeenCalledWith(
    "docker-credential-desktop",
    ["get"],
    expect.objectContaining({ input: '{"ServerURL":"https://index.docker.io/v1/"}\n' }),
  );
});

test.each([JSON.stringify({ Username: "user" }), JSON.stringify({ Secret: "pass" }), "not-json"])(
  "skips incomplete or invalid credential helper output",
  async (output) => {
    fs.readFile.mockResolvedValueOnce(JSON.stringify({ credsStore: "desktop" }));
    execFileAsync.mockResolvedValue({ stdout: output });
    await expect(readCredentials()).resolves.toBeNull();
  },
);

test("skips a credential helper that fails to run", async () => {
  fs.readFile.mockResolvedValueOnce(JSON.stringify({ credsStore: "desktop" }));
  execFileAsync.mockRejectedValue(new Error("helper unavailable"));
  await expect(readCredentials()).resolves.toBeNull();
});
