export default async function verifyPackageSourceRevision({
  sourceRoot,
  conductorRevision,
  execute,
}) {
  const source = (
    await execute("git", ["rev-parse", "HEAD"], { capture: true, cwd: sourceRoot })
  ).stdout.trim();
  if (source !== conductorRevision)
    throw new Error("checked out conductor revision does not match the request");
  return source;
}
