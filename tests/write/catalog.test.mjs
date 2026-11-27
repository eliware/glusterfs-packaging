import { test, expect, jest } from "@jest/globals";
import writeCatalog from "../../src/write/catalog.mjs";

test("delegates catalog writing with the requested arguments and dependencies", async () => {
  const run = jest.fn(async () => "written");
  await expect(
    writeCatalog(["node", "catalog", "--output", "catalog.json"], { runCatalog: run }),
  ).resolves.toBe("written");
});

test("uses process arguments when the caller omits argv", async () => {
  const run = jest.fn(async () => "written");
  await expect(writeCatalog(undefined, { runCatalog: run })).resolves.toBe("written");
  expect(run).toHaveBeenCalledWith(process.argv, { runCatalog: run });
});

test("uses the real catalog runner when no runner override is supplied", async () => {
  await expect(writeCatalog(["node", "catalog", "unexpected"], {})).rejects.toThrow(
    "unexpected argument",
  );
  await expect(writeCatalog(["node", "catalog", "unexpected"])).rejects.toThrow(
    "unexpected argument",
  );
});
