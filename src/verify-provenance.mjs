import { readFile as read, realpath as resolveRealPath, stat as getStat } from "node:fs/promises";
import path from "node:path";
import { default as runCommand } from "./lib/run.mjs";
import verifyProvenanceSignature from "./verify-provenance/signature.mjs";
import parseVerifyProvenanceArguments from "./verify-provenance/cli.mjs";
import parseProvenanceChecksums from "./verify-provenance/checksums.mjs";
import verifyProvenancePayload from "./verify-provenance/payload.mjs";

export default async function verifyProvenance(directory, dependencies = {}) {
  const parsedArguments = parseVerifyProvenanceArguments({
    directory,
    argv: dependencies.argv || process.argv,
    treeRoot: dependencies.treeRoot,
  });
  directory = parsedArguments.directory;
  const treeRoot = parsedArguments.treeRoot;
  const {
    readFile = read,
    stat = getStat,
    realpath = resolveRealPath,
    run = runCommand,
    environment = process.env,
    log = console.log,
    warn = console.warn,
  } = dependencies;
  const provenanceFile = path.join(directory, "provenance.json");
  const checksumsFile = path.join(directory, "checksums.sha256");
  const provenance = JSON.parse(await readFile(provenanceFile, "utf8"));
  const checksums = await readFile(checksumsFile, "utf8");
  const expected = parseProvenanceChecksums(checksums);
  await verifyProvenancePayload({
    directory,
    treeRoot,
    provenance,
    expected,
    checksums,
    readFile,
    stat,
    realpath,
  });
  await verifyProvenanceSignature({ directory, provenanceFile, stat, run, environment, warn });
  log(`Verified provenance for ${provenance.record?.kind || "record"}`);
}
