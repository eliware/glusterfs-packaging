import { test, expect } from "@jest/globals";
import method from "../../../src/local-image/publish/alias-name.mjs";

test("replaces a tag while preserving the repository path", () => {
  expect(method("ghcr.io/eliware/gluster:11.2", "stable")).toBe("ghcr.io/eliware/gluster:stable");
});

test("replaces a digest and supports references without a tag", () => {
  expect(method("ghcr.io/eliware/gluster@sha256:abc", "stable")).toBe(
    "ghcr.io/eliware/gluster:stable",
  );
  expect(method("registry.example:5000/team/image", "latest")).toBe(
    "registry.example:5000/team/image:latest",
  );
});
