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
export const config = { workspaceRoot: "/work" };
export function fixture() {
  const environment = { GLUSTER_EXPECTED_SOURCE: source };
  const rows = [
    row("/work", "exchange/workspaces"),
    row("/lanes/epel10-stable", "builds/epel10-stable"),
    row("/lanes/epel10-rolling", "builds/epel10-rolling"),
    "45 1 0:8 / /workspace rw - tmpfs tmpfs rw",
  ];
  const files = {
    constants: { R_OK: 4, W_OK: 2, X_OK: 1 },
    accessSync: jest.fn(),
    lstatSync: (name) => ({ isFile: () => true, nlink: 1, size: name.split("/")[2].length }),
    readFileSync: (name) => (name.endsWith(".lane") ? name.split("/")[2] : rows.join("\n")),
  };
  return { environment, rows, files, verifyStorage: () => exchange(config, environment, files) };
}
