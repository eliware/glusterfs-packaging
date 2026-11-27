import assertMetadataVersion from "./version.mjs";
export default function assertMetadataDocument(value, label, required = []) {
  assertMetadataVersion(value, label);
  for (const field of required) {
    if (!Object.hasOwn(value, field) || value[field] === null || value[field] === "")
      throw new Error(`${label} is missing required field: ${field}`);
  }
  return value;
}
