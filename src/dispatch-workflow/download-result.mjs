export default async function downloadWorkflowResult({
  artifact,
  mkdir,
  readFile,
  rm,
  run,
  runGh,
  runId,
  tempDir,
  workflow,
}) {
  const output = await tempDir("gluster-workflow-result-");
  try {
    await mkdir(output, { recursive: true });
    await runGh(
      ["run", "download", String(runId), "--name", artifact, "--dir", output],
      `${workflow} run ${runId} artifact download`,
    );
    const file = (
      await run("find", [output, "-type", "f", "-name", "result.json", "-print", "-quit"], {
        capture: true,
      })
    ).stdout.trim();
    if (!file) throw new Error(`${workflow} did not provide result.json`);
    console.log(
      JSON.stringify({ ...JSON.parse(await readFile(file, "utf8")), workflow, run_id: runId }),
    );
  } finally {
    await rm(output, { recursive: true, force: true });
  }
}
