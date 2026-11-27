import { METADATA_VERSION } from "./value.mjs";
export default function withMetadataVersion(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("metadata document must be an object");
  if (Object.hasOwn(value, "meta_version"))
    throw new Error("metadata document uses legacy meta_version");
  if (Object.hasOwn(value, "metadata_version") && value.metadata_version !== METADATA_VERSION)
    throw new Error(
      `metadata version ${String(value.metadata_version)} is unsupported; expected ${METADATA_VERSION}`,
    );
  return { ...value, metadata_version: METADATA_VERSION };
}
