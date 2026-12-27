import path from "node:path";
import cloneSource from "../source/clone.mjs";

export default async function buildSelinuxRpms({
  config,
  selinuxDir,
  exists,
  list,
  remove,
  runInteractive,
}) {
  if (!(await exists(path.join(selinuxDir, "glusterfs-selinux.spec"))))
    await cloneSource({
      repository: config.SELINUX_REPOSITORY,
      sourceDir: selinuxDir,
      sourceRef: config.SELINUX_TAG,
      executeInteractive: runInteractive,
    });
  for (const file of await list(selinuxDir))
    if (file.endsWith(".rpm")) await remove(path.join(selinuxDir, file), { force: true });
  for (const target of ["prep", "rpms", "srcrpm"])
    await runInteractive("make", [target], { cwd: selinuxDir });
}
