import path from "node:path";
import { createSnowflakeGenerator } from "@eliware/common";

const createGenerationId = createSnowflakeGenerator({
  workerId: Number(process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID || 0),
  processId: 6,
});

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
  const generation = createGenerationId();
  return {
    generation,
    generationRoot: path.join(publishRoot, ".generations", generation),
    releaseTarget: (relativePath) => path.join(publishRoot, relativePath),
  };
}
