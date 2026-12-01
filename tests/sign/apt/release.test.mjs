import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import signAptRelease from "../../../src/sign/apt/release.mjs";

const setup = (settings = {}) => {
  const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
  const execute = jest.fn(async () => {});
  const environment = { GPG_TTY: "terminal", KEEP: "value" };
  return { readEnv, execute, environment };
};

test("skips signing when no key is configured", async () => {
  const input = setup();
  await signAptRelease({
    releaseFile: "/repo/dists/stable/Release",
    suite: "stable",
    repository: "/repo",
    ...input,
  });
  expect(input.execute).not.toHaveBeenCalled();
});

test("signs release metadata with its key and optional passphrase", async () => {
  const input = setup({ APT_SIGNING_KEY: "apt-key", APT_SIGNING_PASSPHRASE_FILE: "/key/pass" });
  await signAptRelease({
    releaseFile: "/repo/dists/bookworm/Release",
    suite: "bookworm",
    repository: "/repo",
    ...input,
  });
  expect(input.execute).toHaveBeenCalledTimes(2);
  expect(input.execute.mock.calls[0][1]).toEqual(
    expect.arrayContaining([
      "--clearsign",
      "--local-user",
      "apt-key",
      "/repo/dists/bookworm/Release",
    ]),
  );
  expect(input.execute.mock.calls[1][1]).toContain(
    path.join("/repo", "dists", "bookworm", "Release.gpg"),
  );
  expect(input.execute.mock.calls[0][2]).toEqual({ env: { KEEP: "value" } });
  expect(input.environment.GPG_TTY).toBe("terminal");
});

test("uses the fallback key without passphrase arguments", async () => {
  const input = setup({ RPM_SIGNING_KEY: "rpm-key" });
  await signAptRelease({
    releaseFile: "/repo/dists/stable/Release",
    suite: "stable",
    repository: "/repo",
    ...input,
  });
  expect(input.execute.mock.calls[0][1]).toContain("rpm-key");
  expect(input.execute.mock.calls[0][1]).not.toContain("--passphrase-file");
});

test("uses the process environment when no signing environment is supplied", async () => {
  const input = setup({ APT_SIGNING_KEY: "apt-key" });
  const { environment, ...dependencies } = input;
  await signAptRelease({
    releaseFile: path.join("/repo", "dists", "stable", "Release"),
    suite: "stable",
    repository: "/repo",
    ...dependencies,
  });
  const expected = { ...process.env };
  delete expected.GPG_TTY;
  expect(input.execute.mock.calls[0][2]).toEqual({ env: expected });
  expect(environment.GPG_TTY).toBe("terminal");
});
