import { jest } from "@jest/globals";
import exchange from "../src/conductor/package/jobs/exchange.mjs";

export const source = "fixture:/volume";
export const row = (point, root, volume = source) =>
  "42 1 0:7 /glusterfs-packaging/" +
  root +
  " " +
  point +
  " rw shared:2 - fuse.glusterfs " +
  volume +
  " rw";
export const config = { workspaceRoot: "/work", smokeResultRoot: "/results" };
export function fixture() {
  const environment = { GLUSTER_EXPECTED_SOURCE: source };
  const rows = [row("/work", "exchange/workspaces"), row("/results", "exchange/results")];
  const files = {
    constants: { R_OK: 4, W_OK: 2, X_OK: 1 },
    accessSync: jest.fn(),
    readFileSync: () => rows.join("\n"),
  };
  return { environment, rows, files, verifyStorage: () => exchange(config, environment, files) };
}
