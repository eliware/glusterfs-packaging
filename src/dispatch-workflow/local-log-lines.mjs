import path from "node:path";

export default async function readWorkflowLogLines({
  candidateId,
  logDirectory,
  readFile,
  readdir,
  runId,
}) {
  if (!logDirectory || !candidateId) return 0;
  try {
    const names = (await readdir(logDirectory))
      .filter((name) => name.startsWith(`${runId}-`) && name.endsWith(`-${candidateId}.log`))
      .sort();
    if (!names.length) return 0;
    const contents = await readFile(path.join(logDirectory, names.at(-1)), "utf8");
    return contents ? contents.split(/\r?\n/).filter(Boolean).length : 0;
  } catch {
    return 0;
  }
}
