import path from "node:path";

export default async function copyOptionalCandidateFile({
  source,
  destination,
  exists,
  lstat,
  copy,
  makeDirectory,
}) {
  if (!source || !(await exists(source))) return;
  await makeDirectory(path.posix.dirname(destination), { recursive: true });
  const sourceType = await lstat(source);
  await copy(source, destination, { recursive: sourceType.isDirectory() });
}
