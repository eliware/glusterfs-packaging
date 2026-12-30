import { expect, test } from "@jest/globals";
import subject from "../../../../src/conductor/image/buildkit/log.mjs";
import { hash } from "node:crypto";
test("hashes the redacted log that it saves", async () => {
  let saved;
  const digest = await subject({
    logFile: "log",
    read: async () => "token=secret",
    write: async (file, value) => {
      expect(file).toBe("log");
      saved = value;
    },
  });
  expect(saved).not.toContain("secret");
  expect(digest).toBe(hash("sha256", saved));
});
