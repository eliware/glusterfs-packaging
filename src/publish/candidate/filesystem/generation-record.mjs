import path from "node:path";
import withMetadataVersion from "../../../metadata/version/with-version.mjs";

export default async function writeCandidateGenerationRecord({
  generationRoot,
  candidate,
  generation,
  mode,
  version,
  makeDirectory,
  write,
}) {
  const generationRecord = path.posix.join(generationRoot, "generation.json");
  await makeDirectory(generationRoot, { recursive: true });
  await write(
    generationRecord,
    `${JSON.stringify(
      withMetadataVersion({
        schema: 1,
        generation,
        mode,
        candidate,
        version,
        created: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      }),
      null,
      2,
    )}\n`,
  );
}
