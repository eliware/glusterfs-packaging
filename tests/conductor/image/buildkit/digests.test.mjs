import { expect, jest, test } from "@jest/globals";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import imageDigests from "../../../../src/conductor/image/buildkit/digests.mjs";

test("hashes every export chunk and only the sanitized log", async () => {
  const hash = (value) => createHash("sha256").update(value).digest("hex");
  const write = jest.fn();
  const result = await imageDigests({
    output: "image",
    openFile: () => Readable.from([Buffer.from("oci-"), Buffer.from("export")]),
    logFile: "log",
    read: async () => "token=secret",
    write,
  });
  expect(result).toEqual({
    outputFile: { size: 10, sha256: hash("oci-export") },
    logsDigest: hash("token=[REDACTED]"),
  });
  expect(write).toHaveBeenCalledWith("log", "token=[REDACTED]");
});
