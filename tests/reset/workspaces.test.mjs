import { expect, jest, test } from "@jest/globals";
import resetWorkspaces from "../../src/reset/workspaces.mjs";

test("preserves lane caches when clearing is disabled", async () => {
  const remove = jest.fn();
  const list = async (dir) =>
    dir.endsWith("/workspaces")
      ? [{ name: "debian-stable", isDirectory: () => true }]
      : [{ name: "ccache" }, { name: "build" }];
  await resetWorkspaces({
    workspaceRoot: "/work",
    clearCcache: false,
    makeDirectory: jest.fn(),
    list,
    remove,
  });
  expect(remove).toHaveBeenCalledWith("/work/conductor/workspaces/debian-stable/build", {
    recursive: true,
    force: true,
  });
  expect(remove).not.toHaveBeenCalledWith(
    "/work/conductor/workspaces/debian-stable/ccache",
    expect.anything(),
  );
});
