import * as fs from "node:fs/promises";

export default function createWorkflowStatusWriter({
  dispatchId,
  statusLabel,
  statusPath,
  statusDirectory,
  workflow,
  mkdir = fs.mkdir,
  rename = fs.rename,
  writeFile = fs.writeFile,
}) {
  return async function writeStatus(status) {
    if (!statusPath) return;
    await mkdir(statusDirectory, { recursive: true });
    await writeFile(
      `${statusPath}.tmp`,
      `${JSON.stringify(
        {
          label: statusLabel,
          sort_key: statusLabel,
          workflow,
          dispatch_id: dispatchId,
          updated: new Date().toISOString(),
          ...status,
        },
        null,
        2,
      )}\n`,
    );
    await rename(`${statusPath}.tmp`, statusPath);
  };
}
