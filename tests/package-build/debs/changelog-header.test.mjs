import { expect, test } from "@jest/globals";
import assertDebChangelogHeader from "../../../src/package-build/debs/changelog-header.mjs";

test("accepts GlusterFS headers and rejects missing package headers", () => {
  expect(() => assertDebChangelogHeader("glusterfs (16.0.0-1) unstable\n")).not.toThrow();
  expect(() => assertDebChangelogHeader("not a GlusterFS changelog\n")).toThrow(
    "no GlusterFS package version header",
  );
});
