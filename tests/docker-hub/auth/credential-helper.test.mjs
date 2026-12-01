import { beforeEach, expect, jest, test } from "@jest/globals";

const execFileAsync = jest.fn();
jest.unstable_mockModule("../../../src/lib/values.mjs", () => ({ execFileAsync }));
const { default: readCredentialHelper } =
  await import("../../../src/docker-hub/auth/credential-helper.mjs");

beforeEach(() => execFileAsync.mockReset());

test("uses a registry helper before the configured default helper", async () => {
  execFileAsync.mockResolvedValueOnce({
    stdout: JSON.stringify({ Username: "user", Secret: "secret" }),
  });
  await expect(
    readCredentialHelper(
      { credHelpers: { registry: "specific" }, credsStore: "default" },
      "registry",
    ),
  ).resolves.toEqual({ username: "user", password: "secret" });
  expect(execFileAsync).toHaveBeenCalledWith(
    "docker-credential-specific",
    ["get"],
    expect.objectContaining({ input: '{"ServerURL":"registry"}\n' }),
  );
});

test("returns null when no helper is configured", async () => {
  await expect(readCredentialHelper({}, "registry")).resolves.toBeNull();
  expect(execFileAsync).not.toHaveBeenCalled();
});

test.each([JSON.stringify({ Username: "user" }), "invalid json"])(
  "returns null for incomplete helper data",
  async (stdout) => {
    execFileAsync.mockResolvedValueOnce({ stdout });
    await expect(readCredentialHelper({ credsStore: "default" }, "registry")).resolves.toBeNull();
  },
);

test("returns null when the helper command fails", async () => {
  execFileAsync.mockRejectedValueOnce(new Error("missing helper"));
  await expect(readCredentialHelper({ credsStore: "default" }, "registry")).resolves.toBeNull();
});
