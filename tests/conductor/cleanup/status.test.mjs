import { expect, jest, test } from "@jest/globals";
import cleanupConductorStatus from "../../../src/conductor/cleanup/status.mjs";

test("stops status reporting and removes its temporary directory", async () => {
  const conductorStatus = { stop: jest.fn() };
  const rm = jest.fn(async () => {});
  await cleanupConductorStatus({ conductorStatus, statusDirectory: "/status", rm });
  expect(conductorStatus.stop).toHaveBeenCalled();
  expect(rm).toHaveBeenCalledWith("/status", { recursive: true, force: true });
});

test("skips absent status resources", async () => {
  const rm = jest.fn();
  await cleanupConductorStatus({ conductorStatus: null, statusDirectory: "", rm });
  expect(rm).not.toHaveBeenCalled();
});
