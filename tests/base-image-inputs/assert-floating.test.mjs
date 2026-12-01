import { test, expect } from "@jest/globals";
import method from "../../src/base-image-inputs/assert-floating.mjs";

test("accepts non-empty moving tag references", () => {
  expect(() => method({ centos: "quay.io/centos/centos:stream10" })).not.toThrow();
});

test.each([null, [], "image"])("rejects invalid base image collections: %j", (value) => {
  expect(() => method(value)).toThrow("base image references must be an object");
});

test.each(["", "  ", null, 42])("rejects invalid image tags: %j", (reference) => {
  expect(() => method({ centos: reference })).toThrow(
    "base image centos must have a tag reference",
  );
});

test("rejects digest-pinned image references", () => {
  expect(() => method({ centos: "image@sha256:digest" })).toThrow(
    "base image centos must use a moving tag without a digest pin",
  );
});
