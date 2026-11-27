import { test, expect } from "@jest/globals";
import readCatalogSettings from "../../../src/write/catalog/settings.mjs";

test("reads catalog options and applies defaults", () => {
  const args = new Map([
    ["candidate", "c1"],
    ["output", "catalog.json"],
  ]);
  const result = readCatalogSettings({ args, required: (key) => args.get(key) });
  expect(result).toMatchObject({
    output: "catalog.json",
    candidate: "c1",
    channel: "stable",
    packageOnly: false,
  });
});

test("reads publication and image options", () => {
  const args = new Map([
    ["candidate", "c2"],
    ["output", "out"],
    ["publish-root", "repo"],
    ["channel", "preview"],
    ["package-only", "1"],
    ["image", "repo:tag"],
    ["digest", "sha256:abc"],
  ]);
  expect(readCatalogSettings({ args, required: (key) => args.get(key) })).toMatchObject({
    root: "repo",
    channel: "preview",
    packageOnly: true,
    imageReference: "repo:tag",
    imageDigest: "sha256:abc",
  });
});
