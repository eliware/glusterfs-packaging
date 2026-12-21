import { expect, test } from "@jest/globals";
import processIdentity from "../../src/conductor/process-identity.mjs";

test("uses the current platform and process information by default", async () => {
  const identity = await processIdentity(process.pid);
  expect(identity === null || typeof identity === "string").toBe(true);
});

test("identifies a Linux process by boot and start time", async () => {
  const read = async (file) =>
    file.endsWith("/stat")
      ? `42 (node (worker)) ${["S", ...Array(18).fill("0"), "123"].join(" ")}`
      : "boot-id\n";
  await expect(processIdentity(42, { platform: "linux", read })).resolves.toBe("boot-id:123");
});

test("leaves identity unknown when process information is unavailable", async () => {
  const options = {
    platform: "linux",
    read: async () => {
      throw new Error("unavailable");
    },
  };
  await expect(processIdentity(42, options)).resolves.toBeNull();
  await expect(processIdentity(0, options)).resolves.toBeNull();
  await expect(processIdentity(42, { platform: "win32" })).resolves.toBeNull();
  await expect(
    processIdentity(42, { platform: "linux", read: async () => "invalid" }),
  ).resolves.toBeNull();
  await expect(
    processIdentity(42, {
      platform: "linux",
      read: async (file) =>
        file.endsWith("/stat") ? `42 (node) ${Array(20).fill("0").join(" ")}` : "",
    }),
  ).resolves.toBeNull();
});
