import { readFile, rm } from "node:fs/promises";
import { default as parseJson } from "../../../serialization/parse-json.mjs";
import writeAtomic from "./atomic.mjs";
import publicationStateFile from "../publication-state-file.mjs";
import imageFields from "../fields.mjs";
import findPublishedImageDigest from "./digest.mjs";
export default async function writeLocalImageResult(config) {
  const pushedDigest = await findPublishedImageDigest({
    ...config,
    required: config.requirePublishedDigest,
  });
  const validation = parseJson(
    await readFile(config.validationFile, "utf8"),
    "container validation",
  );
  const result = {
    image: config.image,
    digest: pushedDigest || "local",
    ...imageFields(config),
    container_validation: validation,
    workflow: null,
    run_id: config.conductorRunId,
  };
  await writeAtomic(config.outputFile, result);
  await rm(publicationStateFile(config), { force: true });
  console.log(JSON.stringify(result));
}
