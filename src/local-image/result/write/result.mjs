import findPublishedImageDigest from "./digest.mjs";
import writeLocalImageDocument from "./writer.mjs";
export default async function writeLocalImageResult(config) {
  const pushedDigest = await findPublishedImageDigest({
    ...config,
    required: config.requirePublishedDigest,
  });
  return writeLocalImageDocument(config, pushedDigest);
}
