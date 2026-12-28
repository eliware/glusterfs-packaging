import { expect, jest, test } from "@jest/globals";
import writePackagesDocument from "../../src/rebuild-catalog/packages-document.mjs";

test("writes the generated package index document", async () => {
  const write = jest.fn(async () => {});
  await writePackagesDocument({
    root: "/repo",
    packages: [{ id: "rpm" }],
    write,
    now: () => new Date("2026-12-27T00:00:00.000Z"),
  });
  expect(write).toHaveBeenCalledWith("/repo/metadata/packages.json", {
    schema: 1,
    generated: "2026-12-27T00:00:00.000Z",
    packages: [{ id: "rpm" }],
  });
});

test("uses the current time when no clock is supplied", async () => {
  const write = jest.fn(async () => {});
  await writePackagesDocument({ root: "/repo", packages: [], write });
  expect(write.mock.calls[0][1].generated).toEqual(expect.any(String));
});
