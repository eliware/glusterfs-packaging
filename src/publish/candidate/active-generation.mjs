import { default as atomicWrite } from "../../lib/atomic-write.mjs";
import { default as withMetadataVersion } from "../../metadata/version/with-version.mjs";

export default async function writeActiveGeneration({
  metadataPath,
  generation,
  write = atomicWrite,
  now = () => new Date(),
}) {
  const metadata = withMetadataVersion({
    schema: 1,
    generation,
    updated: now()
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z"),
  });
  await write(metadataPath, `${JSON.stringify(metadata, null, 2)}\n`);
}
