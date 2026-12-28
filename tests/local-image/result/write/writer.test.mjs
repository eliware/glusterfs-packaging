import { expect, jest, test } from "@jest/globals";
import writeLocalImageDocument from "../../../../src/local-image/result/write/writer.mjs";

test("writes the local image result and clears its pending state", async () => {
  const config = {
    validationFile: "/tmp/validation.json",
    outputFile: "/tmp/result.json",
    publicationStateFile: "/tmp/pending.json",
  };
  const result = { image: "ghcr.io/example/image", status: "passed" };
  const write = jest.fn(async () => {});
  const remove = jest.fn(async () => {});
  const log = jest.fn();
  await expect(
    writeLocalImageDocument(config, "sha256:digest", {
      read: async () => '{"status":"passed"}',
      parse: JSON.parse,
      createResult: () => result,
      write,
      remove,
      log,
    }),
  ).resolves.toBe(result);
  expect(write).toHaveBeenCalledWith(config.outputFile, result);
  expect(remove).toHaveBeenCalledWith(config.publicationStateFile, { force: true });
  expect(log).toHaveBeenCalledWith(JSON.stringify(result));
});
