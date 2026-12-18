import path from "node:path";
import { mkdir, readFile, readdir } from "node:fs/promises";
import { default as readMetadata } from "../../metadata/io/read.mjs";
import { default as writeMetadata } from "../../metadata/io/write.mjs";
import parseCatalogArguments from "./arguments.mjs";
import buildCatalogLists from "./lists.mjs";
import writeCatalogRecord from "./write/record.mjs";
import writeCatalogDocument from "./write/document.mjs";
import readCatalogSettings from "./settings.mjs";
import createCatalogRecord from "./record.mjs";
export default async function writeCatalog(argv = process.argv, dependencies = {}) {
  const {
    parseCatalogArguments: parseArguments = parseCatalogArguments,
    readCatalogSettings: readSettings = readCatalogSettings,
    buildCatalogLists: makeLists = buildCatalogLists,
    writeCatalogRecord: writeRecord = writeCatalogRecord,
    writeCatalogDocument: writeDocument = writeCatalogDocument,
    readMetadata: readMetadataFile = readMetadata,
    writeMetadata: writeMetadataFile = writeMetadata,
    readFile: read = readFile,
    readdir: listDirectory = readdir,
    mkdir: makeDirectory = mkdir,
  } = dependencies;
  const { args, required } = parseArguments(argv);
  const settings = readSettings({ args, required });
  const { output, root, channel, candidate, packageOnly } = settings;
  const createRecord = dependencies.createCatalogRecord || createCatalogRecord;
  const { record, packageFormat, publicationGeneration } = await createRecord({
    args,
    required,
    settings,
    read,
    validate: dependencies.assertValidationRecord,
  });
  const readJson = (file) => readMetadataFile(file, { allowMissing: true });
  await writeRecord({
    root,
    channel,
    candidate,
    packageOnly,
    packageFormat,
    distribution: record.distribution,
    suite: args.get("suite") || undefined,
    record,
    mkdir: makeDirectory,
    writeMetadata: writeMetadataFile,
  });
  const { stable, previews, packages, images } = await makeLists({
    root,
    channel,
    record,
    readJson,
    readdir: listDirectory,
  });
  if (root)
    await writeMetadataFile(path.join(root, "metadata/packages.json"), {
      schema: 1,
      generated: new Date().toISOString(),
      packages,
    });
  await writeDocument({
    output,
    publicationGeneration,
    stable,
    previews,
    packages,
    images,
    mkdir: makeDirectory,
    writeMetadata: writeMetadataFile,
  });
}
