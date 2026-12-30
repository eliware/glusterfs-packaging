import fs from "node:fs";
import storage from "./storage.mjs";

export default function exchange(config = {}, environment = process.env, files = fs) {
  return storage(files, environment.GLUSTER_EXPECTED_SOURCE, [
    [
      config.workspaceRoot ??
        environment.CONDUCTOR_WORKSPACE_ROOT ??
        "/var/lib/gluster-packaging/workspaces",
      "exchange/workspaces",
    ],
    [
      config.smokeResultRoot ??
        environment.CONDUCTOR_SMOKE_RESULT_ROOT ??
        "/var/lib/gluster-packaging/smoke-results",
      "exchange/results",
    ],
  ]);
}
