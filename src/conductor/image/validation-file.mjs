import path from "node:path";

export default async function withImageValidationFile({
  containerValidation,
  tempDir,
  writeFile,
  removePath,
  run,
}) {
  const directory = await tempDir("gluster-container-validation-");
  const file = path.join(directory, "container-validation.json");
  await writeFile(file, `${JSON.stringify(containerValidation, null, 2)}\n`);
  try {
    return await run(file);
  } finally {
    await removePath(directory, { recursive: true, force: true });
  }
}
