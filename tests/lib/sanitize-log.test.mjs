import { expect, test } from "@jest/globals";
import sanitizeBuildLog from "../../src/lib/sanitize-log.mjs";

test("redacts credentials and private keys from build logs", () => {
  const input = [
    "Authorization: Bearer sensitive-token",
    "https://user:password@example.org/repo",
    "token=another-secret",
    "-----BEGIN PRIVATE KEY-----\nprivate-data\n-----END PRIVATE KEY-----",
  ].join("\n");
  const output = sanitizeBuildLog(input);
  expect(output).not.toContain("sensitive-token");
  expect(output).not.toContain("user:password");
  expect(output).not.toContain("another-secret");
  expect(output).not.toContain("private-data");
  expect(output).toContain("[REDACTED PRIVATE KEY]");
});

test("keeps the diagnostic and removes secrets from a binary log", () => {
  const output = sanitizeBuildLog(
    Buffer.from("export failed https://example.invalid/?access_token=hidden&key=private"),
  );
  expect(output).toBe(
    "export failed https://example.invalid/?access_token=[REDACTED]&key=[REDACTED]",
  );
});
