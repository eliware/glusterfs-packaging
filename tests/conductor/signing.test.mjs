import { test, expect, jest } from "@jest/globals";
import prepare from "../../src/conductor/signing.mjs";
const key = "A".repeat(40);
const files = {
  mkdir: jest.fn(),
  readFile: async () => "1 0 0:4 / /run/signing rw - tmpfs tmpfs rw",
};
test("imports only the mounted key and checks its full fingerprint in memory", async () => {
  const env = { RPM_SIGNING_KEY: key };
  const run = jest.fn(async () => ({ stdout: "sec:x\nfpr:::::::::" + key + ":\n" }));
  await prepare(env, run, files);
  expect(files.mkdir).toHaveBeenCalledWith("/run/signing/gnupg", { mode: 448, recursive: true });
  expect(env).toMatchObject({
    GNUPGHOME: "/run/signing/gnupg",
    PROVENANCE_SIGNING_KEY: key,
    RELEASE_MANIFEST_SIGNING_KEY: key,
  });
  expect(run.mock.calls[0][1]).toContain("/run/key/private.asc");
  expect(run.mock.calls[0][2].sensitive).toBe(true);
  await expect(prepare({ RPM_SIGNING_KEY: "B".repeat(40) }, run, files)).rejects.toThrow(
    "Unexpected",
  );
});
test("rejects a disk signing home before import", async () => {
  const run = jest.fn();
  await expect(
    prepare({ RPM_SIGNING_KEY: key }, run, { readFile: async () => "" }),
  ).rejects.toThrow("tmpfs");
  expect(run).not.toHaveBeenCalled();
});
test("requires the signing fingerprint before file access", async () => {
  await expect(prepare({}, jest.fn())).rejects.toThrow("fingerprint");
});
