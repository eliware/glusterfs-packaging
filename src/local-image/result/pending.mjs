import writeAtomic from "./write/atomic.mjs";
import publicationStateFile from "./publication-state-file.mjs";
import imageFields from "./fields.mjs";
export default async function writePendingImagePublication(config) {
  await writeAtomic(publicationStateFile(config), {
    status: "pending",
    created: new Date().toISOString(),
    image: config.image,
    aliases: config.aliases || [],
    ...imageFields(config),
    validation_file: config.validationFile,
    runtime: config.runtime,
    conductor_run_id: config.conductorRunId,
    output_file: config.outputFile,
  });
}
