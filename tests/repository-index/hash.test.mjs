import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { expect, test } from "@jest/globals";
import hashFile from "../../src/repository-index/hash.mjs";

test("hashes streamed file contents", async () => {
  const expected = createHash("sha256").update("abc").digest("hex");
  await expect(hashFile("/file", createHash, () => Readable.from(["a", "bc"]))).resolves.toBe(
    expected,
  );
});

test("includes the file path when the stream fails", async () => {
  const cause = new Error("read failed");
  const stream = () =>
    new Readable({
      read() {
        this.destroy(cause);
      },
    });
  await expect(hashFile("/file", createHash, stream)).rejects.toMatchObject({
    message: "Could not hash repository file /file: read failed",
    cause,
  });
});
