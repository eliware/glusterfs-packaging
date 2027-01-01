import storage from "../../../../src/conductor/package/jobs/storage.mjs";
import { test, expect } from "@jest/globals";
import { fixture, source } from "../../../../test-fixtures/gluster.mjs";

test.each([0, 1, 2])("requires one accessible Gluster mount at index %i", (index) => {
  for (const alter of [
    (line) => line.replace(source, "wrong:/other"),
    (line) => line.replace("fuse.glusterfs", "ext4"),
    (line) => line.replace("glusterfs-packaging/", "other/"),
    (line) => line.replace(" - ", " "),
    (line) => line + "\n" + line,
    (line) => line + "\n" + line.replace(" rw shared", "/nested rw shared"),
    () => "",
  ]) {
    const { verifyStorage, rows } = fixture();
    rows[index] = alter(rows[index]);
    expect(verifyStorage).toThrow("Gluster mount identity mismatch");
  }
});

test("requires independent configuration and accessible roots", () => {
  const { environment, files } = fixture();
  const verifyStorage = () =>
    storage(files, environment.GLUSTER_EXPECTED_SOURCE, [["/work", "exchange/workspaces"]]);
  expect(verifyStorage()).toBe(source);
  files.accessSync.mockImplementation(() => {
    throw new Error("EACCES");
  });
  expect(verifyStorage).toThrow("EACCES");
  for (const value of [undefined, "", " /volume", "fixture:/volume\n"]) {
    environment.GLUSTER_EXPECTED_SOURCE = value;
    expect(verifyStorage).toThrow("GLUSTER_EXPECTED_SOURCE");
  }
});
