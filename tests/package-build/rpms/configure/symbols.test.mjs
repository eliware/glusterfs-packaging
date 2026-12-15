import { jest, test, expect } from "@jest/globals";
import correctSymbols from "../../../../src/package-build/rpms/configure/symbols.mjs";

test("corrects the EL10 symbol assignment", async () => {
  const readFile = jest.fn(async () =>
    [
      "before",
      'lt_cv_sys_global_symbol_to_cdecl="$SED -n"\\',
      "$lt_cdecl_hook",
      "a",
      "b",
      "c",
      "after",
    ].join("\n"),
  );
  const writeFile = jest.fn(async () => {});
  await correctSymbols({ readFile, sourceDir: "/source", writeFile });
  expect(readFile).toHaveBeenCalledWith("/source/configure", "utf8");
  const [file, contents] = writeFile.mock.calls[0];
  expect(file).toBe("/source/configure");
  expect(contents.split("\n")).toHaveLength(3);
  expect(contents).toContain("extern int");
  expect(contents).toContain("extern char");
  expect(contents).toMatch(/^before\n.*\nafter$/);
});

test("leaves an unrecognized assignment unchanged", async () => {
  const readFile = jest.fn(async () => 'lt_cv_sys_global_symbol_to_cdecl="$SED -n"\\\nother');
  const writeFile = jest.fn(async () => {});
  await correctSymbols({ readFile, sourceDir: "/source", writeFile });
  expect(writeFile).not.toHaveBeenCalled();
});
