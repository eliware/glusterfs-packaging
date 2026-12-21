import atomicWrite from "../../lib/atomic-write.mjs";
import stringifyJson from "../../serialization/stringify-json.mjs";
export default async function persistMigration(file, document) {
  await atomicWrite(file, stringifyJson(document));
}
