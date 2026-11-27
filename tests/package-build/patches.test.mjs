import { expect, jest, test } from "@jest/globals";
import adjustDebSource from "../../src/package-build/patches.mjs";

test("leaves absent Debian patch files unchanged", async () => {
  const write = jest.fn();
  const log = jest.fn();
  await adjustDebSource({
    sourceDir: "/source",
    target: "debian",
    has: jest.fn(async () => false),
    read: jest.fn(),
    write,
    log,
  });
  expect(write).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
});
