import removeChildren from "./children.mjs";
import { METADATA_VERSION } from "../metadata/version/value.mjs";

export default async function resetConductorState({
  conductorRoot,
  makeDirectory,
  list,
  remove,
  write,
}) {
  await makeDirectory(conductorRoot, { recursive: true });
  await removeChildren(conductorRoot, new Set(), { list, remove });
  await write(
    `${conductorRoot}/state.json`,
    `${JSON.stringify({ metadata_version: METADATA_VERSION, schema: 1, checkpoints: {}, runs: [] }, null, 2)}\n`,
  );
}
