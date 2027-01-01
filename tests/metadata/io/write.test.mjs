import { test, expect, jest } from "@jest/globals";
const writeFile = jest.fn(),
  rename = jest.fn();
jest.unstable_mockModule("node:fs/promises", () => ({ writeFile, rename }));
const { default: write } = await import("../../../src/metadata/io/write.mjs");
test("writes and replaces a versioned record atomically", async () => {
  const file = "/fixture/catalog.json";
  await write(file, { schema: 1 });
  expect(writeFile.mock.calls[0][0]).toBe(file);
  const saved = await write(
    file,
    { schema: 1, packages: [] },
    { atomic: true, required: ["schema"] },
  );
  const [temp, contents] = writeFile.mock.calls[1];
  expect(JSON.parse(contents)).toEqual(saved);
  expect(temp).not.toBe(file);
  expect(rename).toHaveBeenCalledWith(temp, file);
});
