import path from "node:path";
import { randomUUID } from "node:crypto";

export default async function createPublicationContext({ publishRoot, exists, run }) {
  if (!(await exists(publishRoot)))
    throw new Error(`publication root does not exist: ${publishRoot}`);
  const worktree = (
    await run("git", ["-C", publishRoot, "rev-parse", "--is-inside-work-tree"], {
      capture: true,
    })
  ).stdout.trim();
  if (worktree !== "true")
    throw new Error(
      `publication root is not a Git worktree: ${publishRoot} (${worktree || "unknown"})`,
    );
  const generation = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid}-${randomUUID().slice(0, 8)}`;
  return {
    generation,
    generationRoot: path.join(publishRoot, ".generations", generation),
    releaseTarget: (relativePath) => path.join(publishRoot, relativePath),
  };
}
