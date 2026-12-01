import { withMetadataVersion } from "../../metadata/version.mjs";

export default function createPackageSmokeValidationRecord(record) {
  return withMetadataVersion(record);
}
