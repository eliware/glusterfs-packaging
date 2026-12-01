import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import rotateBackupGenerations from "../../src/backup/rotate-generations.mjs";

const setup = (overrides = {}) => ({
  root: "/backups",
  retention: 3,
  mkdir: jest.fn(async () => {}),
  remove: jest.fn(async () => {}),
  move: jest.fn(async () => {}),
  ...overrides,
});

test("removes the oldest generation and shifts the retained backups", async () => {
  const input = setup();
  await rotateBackupGenerations(input);
  expect(input.mkdir).toHaveBeenCalledWith("/backups", { recursive: true });
  expect(input.remove).toHaveBeenCalledWith(path.join("/backups", "3"), {
    recursive: true,
    force: true,
  });
  expect(input.move.mock.calls).toEqual([
    [path.join("/backups", "2"), path.join("/backups", "3")],
    [path.join("/backups", "1"), path.join("/backups", "2")],
  ]);
});

test("ignores missing generations and propagates other move errors", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  await expect(
    rotateBackupGenerations(setup({ retention: 2, move: jest.fn().mockRejectedValue(missing) })),
  ).resolves.toBeUndefined();
  await expect(
    rotateBackupGenerations(
      setup({ retention: 2, move: jest.fn().mockRejectedValue(new Error("denied")) }),
    ),
  ).rejects.toThrow("denied");
});

test("supports a single retained generation without moving older directories", async () => {
  const input = setup({ retention: 1 });
  await rotateBackupGenerations(input);
  expect(input.move).not.toHaveBeenCalled();
});
