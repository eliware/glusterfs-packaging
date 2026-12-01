import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/targets.mjs";

test("selects all supported RPM smoke targets", () =>
  expect(method({ format: "rpm" })).toEqual([
    "centos-stream-10",
    "rocky-10",
    "almalinux-10",
    "oracle-linux-10",
  ]));

test("selects Debian and Ubuntu targets from the distribution", () => {
  expect(method({ format: "deb", distribution: "debian" })).toEqual(["debian-bookworm"]);
  expect(method({ format: "deb", distribution: "ubuntu" })).toEqual(["ubuntu-noble"]);
});
