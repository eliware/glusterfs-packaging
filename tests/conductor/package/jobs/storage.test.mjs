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
