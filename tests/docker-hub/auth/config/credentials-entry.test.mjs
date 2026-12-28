import { expect, test } from "@jest/globals";
import findDockerHubRegistryEntry from "../../../../src/docker-hub/auth/config/credentials-entry.mjs";

test("selects the supported registry entry in the configured priority order", () => {
  expect(
    findDockerHubRegistryEntry(
      { auths: { "docker.io": { auth: "last" }, "registry-1.docker.io": { auth: "preferred" } } },
      "auths",
    ),
  ).toEqual({ auth: "preferred" });
  expect(findDockerHubRegistryEntry({}, "auths")).toBeUndefined();
});
