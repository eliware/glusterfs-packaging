import { expect, jest, test } from "@jest/globals";
import durableWrite from "../../src/candidate-readiness/durable-write.mjs";

const setup = () => {
  const handle = {
    writeFile: jest.fn(async () => {}),
    sync: jest.fn(async () => {}),
    close: jest.fn(async () => {}),
  };
  const openFile = jest.fn(async () => handle);
  const move = jest.fn(async () => {});
  return { handle, openFile, move };
};

test("writes, syncs, closes, and renames a unique temporary file", async () => {
  const input = setup();
  await durableWrite("/candidate/manifest.json", "contents", {
    ...input,
    processId: 7,
    createId: () => "id",
  });
  expect(input.openFile).toHaveBeenCalledWith("/candidate/manifest.json.7.id.tmp", "w");
  expect(input.handle.writeFile).toHaveBeenCalledWith("contents");
  expect(input.handle.sync).toHaveBeenCalled();
  expect(input.handle.close).toHaveBeenCalled();
  expect(input.move).toHaveBeenCalledWith(
    "/candidate/manifest.json.7.id.tmp",
    "/candidate/manifest.json",
  );
});

test("closes the temporary file when writing fails", async () => {
  const input = setup();
  input.handle.writeFile.mockRejectedValueOnce(new Error("write failed"));
  await expect(durableWrite("/file", "contents", input)).rejects.toThrow("write failed");
  expect(input.handle.close).toHaveBeenCalled();
  expect(input.move).not.toHaveBeenCalled();
});
