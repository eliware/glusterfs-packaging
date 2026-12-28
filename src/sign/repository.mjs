import path from "node:path";
import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
import { repoRoot } from "../lib/values.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import publishSignedRepository from "./repository/publication.mjs";
import signRpmRepositoryArtifacts from "./repository/artifacts.mjs";
import createRepositorySigningEnvironment from "./repository/environment.mjs";

export default async function signRepository(
  versionDir = process.argv[2] || path.join(repoRoot, "artifacts/el10/x86_64/stable"),
  stableDir = process.argv[3] || path.join(repoRoot, "artifacts/el10/x86_64/stable"),
  dependencies = {},
) {
  const {
    readEnv = env,
    list = readdir,
    copy = cp,
    createDirectory = mkdir,
    removePath = rm,
    write = writeFile,
    execute = run,
    executeInteractive = runInteractive,
    root = repoRoot,
    environment = process.env,
    log = console.log,
  } = dependencies;
  const { key, passphrase, signingEnv } = createRepositorySigningEnvironment({
    readEnv,
    environment,
  });
  await signRpmRepositoryArtifacts({
    versionDir,
    key,
    passphrase,
    signingEnv,
    list,
    execute,
    executeInteractive,
    write,
  });
  await publishSignedRepository({
    key,
    versionDir,
    stableDir,
    root,
    environment: signingEnv,
    execute,
    createDirectory,
    removePath,
    copy,
    write,
  });
  log(`Signed repositories with ${key}`);
}
