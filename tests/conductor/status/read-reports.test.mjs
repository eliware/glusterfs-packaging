import { expect, jest, test } from "@jest/globals";
const constants = { O_RDONLY: 0, O_NOFOLLOW: 1, O_NONBLOCK: 2 };
jest.unstable_mockModule("node:fs/promises", () => ({
  constants,
  readdir: async () => [],
  open: jest.fn(),
}));
const { default: readStatusReports } =
  await import("../../../src/conductor/status/read-reports.mjs");
function setup(text, regular = true, nlink = 1) {
  const file = {
    stat: async () => ({ isFile: () => regular, nlink }),
    readFile: jest.fn(async () => text),
    close: jest.fn(),
  };
  const input = {
    directory: "/status",
    readDirectory: async () => ["a.json", "notes.txt"],
    openReport: jest.fn(async () => file),
  };
  return { file, input };
}
test("reads only the report and ignores external log paths", async () => {
  const { file, input } = setup(
    JSON.stringify({ state: "queued", log_file: "/outside/private", log: "4" }),
  );
  await expect(readStatusReports(input)).resolves.toEqual([{ state: "queued", log: "4" }]);
  expect(input.openReport).toHaveBeenCalledTimes(1);
  expect(input.openReport).toHaveBeenCalledWith(
    "/status/a.json",
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  expect(file.close).toHaveBeenCalledTimes(1);
});
test.each([
  [false, 1],
  [true, 2],
])("skips unsafe status entries", async (regular, nlink) => {
  const { file, input } = setup("{}", regular, nlink);
  await expect(readStatusReports(input)).resolves.toEqual([]);
  expect(file.readFile).not.toHaveBeenCalled();
  expect(file.close).toHaveBeenCalledTimes(1);
});
test("closes invalid reports and handles empty directories", async () => {
  const { file, input } = setup("invalid");
  await expect(readStatusReports(input)).resolves.toEqual([]);
  expect(file.close).toHaveBeenCalledTimes(1);
  await expect(readStatusReports({ directory: "/empty" })).resolves.toEqual([]);
});
