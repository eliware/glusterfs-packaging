import { readFile } from "node:fs/promises";
import { default as parseJson } from "../../serialization/parse-json.mjs";
import writeLocalImageResult from "./write/result.mjs";
import imageFields from "./fields.mjs";
export default async function reconcilePendingImagePublication(file, commandRunner) {
  const pending = parseJson(await readFile(file, "utf8"), `pending image publication ${file}`);
  if (pending.status !== "pending")
    throw new Error(`unsupported pending publication state: ${pending.status}`);
  await writeLocalImageResult({
    image: pending.image,
    aliases: pending.aliases || [],
    ...imageFields(pending, true),
    validationFile: pending.validation_file,
    runtime: pending.runtime || "docker",
    conductorRunId: pending.conductor_run_id,
    outputFile: pending.output_file,
    publicationStateFile: file,
    requirePublishedDigest: true,
    run: commandRunner,
  });
  return parseJson(
    await readFile(pending.output_file, "utf8"),
    `reconciled image result ${pending.output_file}`,
  );
}
