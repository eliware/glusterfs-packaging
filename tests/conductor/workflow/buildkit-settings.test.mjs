import { test, expect, jest } from "@jest/globals";
import readBuildkitSettings from "../../../src/conductor/workflow/buildkit-settings.mjs";

const environment = {
  BUILDKIT_HOST: "tcp://buildkit.internal:1234",
  BUILDKIT_TLS_CA: "/certs/ca.pem",
  BUILDKIT_TLS_CERT: "/certs/cert.pem",
  BUILDKIT_TLS_KEY: "/certs/key.pem",
};

test("validates the remote endpoint and readable TLS files", async () => {
  const read = jest.fn(async () => Buffer.from("certificate"));
  await expect(readBuildkitSettings(environment, read)).resolves.toEqual({
    endpoint: "tcp://buildkit.internal:1234",
    tls: ["cacert=/certs/ca.pem", "cert=/certs/cert.pem", "key=/certs/key.pem"],
  });
  expect(read).toHaveBeenCalledTimes(3);
});

test("normalizes bare TCP endpoints and rejects unsafe TLS option paths", async () => {
  await expect(
    readBuildkitSettings({ ...environment, BUILDKIT_HOST: "buildkit.internal:1234" }, jest.fn()),
  ).resolves.toMatchObject({ endpoint: "tcp://buildkit.internal:1234" });
  await expect(
    readBuildkitSettings({ ...environment, BUILDKIT_TLS_KEY: "/certs/key,other.pem" }, jest.fn()),
  ).rejects.toThrow("must not contain commas");
});

test("rejects missing or nonremote endpoints", async () => {
  await expect(readBuildkitSettings({}, jest.fn())).rejects.toThrow("BUILDKIT_HOST is required");
  for (const endpoint of [
    "invalid",
    "tcp://[",
    "unix:///run/buildkit.sock",
    "tcp://buildkit.internal",
  ]) {
    await expect(
      readBuildkitSettings({ ...environment, BUILDKIT_HOST: endpoint }, jest.fn()),
    ).rejects.toThrow("remote TCP endpoint");
  }
});

test("rejects missing and unreadable TLS files", async () => {
  const missing = { ...environment, BUILDKIT_TLS_KEY: "" };
  await expect(readBuildkitSettings(missing, jest.fn())).rejects.toThrow(
    "BUILDKIT_TLS_KEY is required",
  );
  await expect(
    readBuildkitSettings(environment, async (file) => {
      if (file === environment.BUILDKIT_TLS_KEY) throw new Error("missing key");
      return Buffer.from("certificate");
    }),
  ).rejects.toThrow("BUILDKIT_TLS_KEY must point to a readable file");
});
