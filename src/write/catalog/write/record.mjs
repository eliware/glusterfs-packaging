import path from "node:path";
import { default as packagePublicationRelativePath } from "../../../publication/paths/package-relative.mjs";

export default async function writeCatalogRecord({
  root,
  channel,
  candidate,
  packageOnly,
  packageFormat,
  distribution,
  suite,
  record,
  mkdir,
  writeMetadata,
}) {
  if (!root) return;
  const recordName = (value) => String(value).replace(/[^a-zA-Z0-9._-]+/g, "-");
  await mkdir(path.join(root, "metadata"), { recursive: true });
  const recordDirectory = path.join(root, "metadata/records", channel, recordName(distribution));
  await mkdir(recordDirectory, { recursive: true });
  await writeMetadata(
    path.join(
      recordDirectory,
      `${recordName(candidate)}-${packageOnly ? "package" : "image"}.json`,
    ),
    record,
  );
  if (channel === "stable") {
    await writeMetadata(path.join(root, "metadata/stable.json"), record);
    return;
  }
  if (!packageOnly) return;
  const directory = path.join(
    root,
    packagePublicationRelativePath({
      packageFormat,
      distribution,
      suite,
      channel,
      candidate,
    }),
  );
  await mkdir(directory, { recursive: true });
  await writeMetadata(path.join(directory, "metadata.json"), record);
}
