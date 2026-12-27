import path from "node:path";

export default async function copyCandidateRelease({
  generationRoot,
  source,
  relativeTarget,
  copy,
  makeDirectory,
  remove,
}) {
  const target = path.posix.join(generationRoot, relativeTarget);
  await remove(target, { recursive: true, force: true });
  await makeDirectory(path.posix.dirname(target), { recursive: true });
  await copy(source, target, { recursive: true });
  return target;
}
