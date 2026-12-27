import { afterEach, test, expect, jest } from "@jest/globals";

const settings = {};
const readImagePublicationCredentials = jest.fn(async () => ({
  user: "release-bot",
  token: "gh-token",
}));
const env = jest.fn((name, fallback) => settings[name] ?? fallback);
const required = jest.fn((value, label) => {
  if (!value) throw new Error(`${label} is required`);
  return value;
});
const run = jest.fn(async (_command, args) => {
  if (args[0] === "api") return { stdout: "release-bot\n" };
  if (args[0] === "auth") return { stdout: "gh-token\n" };
  return { stdout: "ghcr.io/eliware/gluster@sha256:published\n" };
});
const runInteractive = jest.fn(async () => {});
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({ env, required, run, runInteractive }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/required.mjs", () => ({
  default: (() => ({ env, required, run, runInteractive }))()["required"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({ env, required, run, runInteractive }))()["run"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({ env, required, run, runInteractive }))()["runInteractive"],
}));
jest.unstable_mockModule("../../src/publish/image/credentials.mjs", () => ({
  default: readImagePublicationCredentials,
}));
const { default: publishImage } = await import("../../src/publish/image.mjs");
const originalArgument = process.argv[2];

afterEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
  readImagePublicationCredentials
    .mockReset()
    .mockResolvedValue({ user: "release-bot", token: "gh-token" });
  env.mockClear();
  required.mockClear();
  run.mockReset().mockImplementation(async (_command, args) => {
    if (args[0] === "api") return { stdout: "release-bot\n" };
    if (args[0] === "auth") return { stdout: "gh-token\n" };
    return { stdout: "ghcr.io/eliware/gluster@sha256:published\n" };
  });
  runInteractive.mockReset().mockResolvedValue(undefined);
  if (originalArgument === undefined) delete process.argv[2];
  else process.argv[2] = originalArgument;
  jest.restoreAllMocks();
});

test("logs into the registry with supplied credentials and pushes the image", async () => {
  process.argv[2] = "ghcr.io/eliware/gluster:11.2";
  readImagePublicationCredentials.mockResolvedValueOnce({ user: "eliware", token: "token" });
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await publishImage();
  expect(readImagePublicationCredentials).toHaveBeenCalledWith({ env, run });
  expect(runInteractive).toHaveBeenNthCalledWith(
    1,
    "docker",
    ["login", "ghcr.io", "--username", "eliware", "--password-stdin"],
    { input: "token" },
  );
  expect(runInteractive).toHaveBeenNthCalledWith(2, "docker", [
    "push",
    "ghcr.io/eliware/gluster:11.2",
  ]);
  expect(output).toHaveBeenCalledWith("sha256:published");
});

test("uses supplied credentials with the configured runtime", async () => {
  readImagePublicationCredentials.mockResolvedValueOnce({ user: "custom-bot", token: "gh-token" });
  settings.CONTAINER_RUNTIME = "podman";
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await publishImage("ghcr.io/eliware/gluster:11.2");
  expect(run).toHaveBeenCalledWith(
    "podman",
    ["image", "inspect", "ghcr.io/eliware/gluster:11.2", "--format", expect.any(String)],
    { capture: true },
  );
  expect(runInteractive).toHaveBeenCalledWith(
    "podman",
    ["login", "ghcr.io", "--username", "custom-bot", "--password-stdin"],
    { input: "gh-token" },
  );
  expect(output).toHaveBeenCalledWith("sha256:published");
});

test("matches image digests when the registry includes a port", async () => {
  settings.GHCR_REGISTRY = "registry.example:5000";
  run.mockResolvedValueOnce({
    stdout: "registry.example:5000/team/image@sha256:published\n",
  });
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await publishImage("registry.example:5000/team/image:tag");
  expect(output).toHaveBeenCalledWith("sha256:published");
});

test("matches image digests when the image has no explicit tag", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await publishImage("ghcr.io/eliware/gluster");
  expect(output).toHaveBeenCalledWith("sha256:published");
});

test("rejects missing image arguments and images outside the configured registry", async () => {
  delete process.argv[2];
  await expect(publishImage()).rejects.toThrow("usage: publish-image.mjs IMAGE is required");
  settings.GHCR_REGISTRY = "registry.example";
  await expect(publishImage("ghcr.io/eliware/gluster:11.2")).rejects.toThrow(
    "image must be hosted at registry.example: ghcr.io/eliware/gluster:11.2",
  );
});

test("rejects pushes when no matching registry digest appears", async () => {
  run.mockImplementation(async () => ({ stdout: "ghcr.io/eliware/other@sha256:wrong\n" }));
  await expect(publishImage("ghcr.io/eliware/gluster:11.2")).rejects.toThrow(
    "could not determine pushed digest for ghcr.io/eliware/gluster:11.2",
  );
});

test("retries failed pushes and propagates the final failure", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  runInteractive
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error("network"))
    .mockRejectedValueOnce(new Error("network"))
    .mockRejectedValueOnce(new Error("network"));
  await expect(publishImage("ghcr.io/eliware/gluster:11.2")).rejects.toThrow("network");
  expect(runInteractive).toHaveBeenCalledTimes(4);
});

test("continues after a successful push retry", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  runInteractive.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("network"));
  await publishImage("ghcr.io/eliware/gluster:11.2");
  expect(runInteractive).toHaveBeenCalledTimes(3);
});
