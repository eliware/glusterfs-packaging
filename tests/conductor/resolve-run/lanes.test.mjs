import { expect, jest, test } from "@jest/globals";
import selectRunLanes from "../../../src/conductor/resolve-run/lanes.mjs";

const setup = (overrides = {}) => ({
  env: (_name, fallback) => fallback,
  dateStamp: () => "20261201",
  buildLanes: jest.fn(() => [{ id: "debian-stable" }, { id: "ubuntu-stable" }]),
  stableTag: "v11.2",
  sourceCommit: "stable-commit",
  rollingCommit: "rolling-commit",
  log: jest.fn(),
  ...overrides,
});

test("builds lanes for the default selection", () => {
  const input = setup({ env: () => "debian-stable,ubuntu-stable" });
  expect(selectRunLanes(input)).toEqual([{ id: "debian-stable" }, { id: "ubuntu-stable" }]);
  expect(input.buildLanes).toHaveBeenCalledWith({
    stableTag: "v11.2",
    sourceCommit: "stable-commit",
    rollingCommit: "rolling-commit",
    date: "20261201",
  });
  expect(input.log).toHaveBeenCalledWith(
    "lane selection",
    expect.stringContaining("debian-stable"),
  );
});

test("uses configured lane selection and rejects empty selections", () => {
  expect(selectRunLanes(setup({ env: () => "ubuntu-stable,debian-stable" }))).toEqual([
    { id: "debian-stable" },
    { id: "ubuntu-stable" },
  ]);
  expect(() => selectRunLanes(setup({ env: () => "missing" }))).toThrow(
    "no conductor lanes selected: missing",
  );
  expect(() => selectRunLanes(setup({ env: () => "debian-stable,typo" }))).toThrow(
    "unknown conductor lanes: typo",
  );
});
