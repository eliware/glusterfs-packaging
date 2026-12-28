import path from "node:path";
import tempDir from "../../lib/temp-dir.mjs";

export default async function withImageWorkspace(config, action, dependencies) {
  const createTempDirectory = dependencies.tempDirectory || tempDir;
  const execute = dependencies.execute;
  const work = await createTempDirectory("gluster-image-");
  config.validationFile = path.join(work, "container-validation.json");
  try {
    await action();
  } finally {
    await execute("rm", ["-rf", "--", work], { capture: true }).catch(() => {});
  }
}
