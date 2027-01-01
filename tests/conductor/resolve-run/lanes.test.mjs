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

test("retains the preview date only for the same source after signing", () => {
  const pending = {
    status: "publication-ready",
    source_commit: "rolling-commit",
    build: { version: "2026.12.29-abc" },
  };
  const input = setup({
    env: () => "ubuntu-rolling",
    buildLanes: ({ date }) => [{ id: "ubuntu-rolling", channel: "preview", date }],
    previous: { checkpoints: { "ubuntu-rolling": { package_candidate: pending } } },
  });
  expect(selectRunLanes(input)[0].date).toBe("2026.12.29");
  pending.build.version = "invalid";
  expect(() => selectRunLanes(input)).toThrow("date");
  pending.source_commit = "other";
  expect(selectRunLanes(input)[0].date).toBe("20261201");
  pending.status = "smoke-test-passed";
  expect(selectRunLanes(input)[0].date).toBe("20261201");
});

test("uses the published package date after a partial preview", () => {
  const checkpoint = {
    status: "partial",
    package: {
      status: "published",
      source_commit: "rolling-commit",
      build: { version: "2026.12.29-abc" },
    },
  };
  const input = setup({
    env: () => "ubuntu-rolling",
    buildLanes: ({ date }) => [{ id: "ubuntu-rolling", channel: "preview", date }],
    previous: { checkpoints: { "ubuntu-rolling": checkpoint } },
  });
  expect(selectRunLanes(input)[0].date).toBe("2026.12.29");
});
test("selects stable before rolling regardless of the requested order", () => {
  const stable = { id: "epel10-stable", channel: "stable" };
  const rolling = { id: "epel10-rolling", channel: "preview" };
  expect(
    selectRunLanes(
      setup({ env: () => "epel10-rolling,epel10-stable", buildLanes: () => [rolling, stable] }),
    ),
  ).toEqual([stable, rolling]);
});
