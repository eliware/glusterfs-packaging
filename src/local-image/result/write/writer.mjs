import { readFile, rm } from "node:fs/promises";
import { default as parseJson } from "../../../serialization/parse-json.mjs";
import writeAtomic from "./atomic.mjs";
import publicationStateFile from "../publication-state-file.mjs";
import createLocalImageResult from "./document.mjs";

export default async function writeLocalImageDocument(config, pushedDigest, dependencies = {}) {
  const read = dependencies.read || readFile;
  const write = dependencies.write || writeAtomic;
  const remove = dependencies.remove || rm;
  const parse = dependencies.parse || parseJson;
  const createResult = dependencies.createResult || createLocalImageResult;
  const log = dependencies.log || console.log;
  const validation = parse(await read(config.validationFile, "utf8"), "container validation");
  const result = createResult({ config, pushedDigest, validation });
  await write(config.outputFile, result);
  await remove(publicationStateFile(config), { force: true });
  log(JSON.stringify(result));
  return result;
}
