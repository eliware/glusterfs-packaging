import { default as withMetadataVersion } from "../../metadata/version/with-version.mjs";

export default function createPackageSmokeValidationRecord(record) {
  return withMetadataVersion(record);
}
