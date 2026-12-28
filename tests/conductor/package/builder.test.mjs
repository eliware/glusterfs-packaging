import { expect, test } from "@jest/globals";
import resolvePackageBuilder from "../../../src/conductor/package/builder.mjs";

test("rejects package lanes without a supported distribution", () => {
  expect(() =>
    resolvePackageBuilder({ lane: { format: "rpm", distribution: "ubuntu" }, env: () => "" }),
  ).toThrow("unsupported package lane: rpm/ubuntu");
});
