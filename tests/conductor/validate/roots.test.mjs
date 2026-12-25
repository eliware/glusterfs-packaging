import { expect, test } from "@jest/globals";
import validateConductorRoots from "../../../src/conductor/validate/roots.mjs";

test("accepts separate roots", async () => {
  await expect(
    validateConductorRoots({ state: "/state", workspace: "/work", staging: "/stage" }),
  ).resolves.toEqual({ state: "/state", workspace: "/work", staging: "/stage" });
});

test("rejects equal and nested roots", async () => {
  await expect(
    validateConductorRoots({ state: "/data/state", workspace: "/data/state" }),
  ).rejects.toThrow("state and workspace roots overlap");
  await expect(validateConductorRoots({ state: "/data", workspace: "/data/work" })).rejects.toThrow(
    "state and workspace roots overlap",
  );
});

test("rejects roots that resolve through symbolic links to the same location", async () => {
  const aliases = new Map([
    ["/canonical", "/storage/shared"],
    ["/alias", "/storage/shared"],
    ["/storage", "/storage"],
    ["/", "/"],
  ]);
  await expect(
    validateConductorRoots({ state: "/canonical", workspace: "/alias" }, async (value) => {
      if (aliases.has(value)) return aliases.get(value);
      const error = new Error("missing");
      error.code = "ENOENT";
      throw error;
    }),
  ).rejects.toThrow("state and workspace roots overlap");
});

test("ignores unset optional roots", async () => {
  await expect(validateConductorRoots({ state: "/state", live: "" })).resolves.toEqual({
    state: "/state",
  });
});

test("rejects when no existing parent can be resolved", async () => {
  await expect(
    validateConductorRoots({ state: "/" }, async () => {
      const error = new Error("missing root");
      error.code = "ENOENT";
      throw error;
    }),
  ).rejects.toThrow("missing root");
});

test("propagates filesystem errors other than a missing path", async () => {
  await expect(
    validateConductorRoots({ state: "/state" }, async () => {
      const error = new Error("access denied");
      error.code = "EACCES";
      throw error;
    }),
  ).rejects.toThrow("access denied");
});
