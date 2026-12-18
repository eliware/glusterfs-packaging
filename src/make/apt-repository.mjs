import path from "node:path";
import { writeFile } from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
import { default as run } from "../lib/run.mjs";
import signAptRelease from "../sign/apt/release.mjs";
import buildAptPackageIndex from "./apt/index.mjs";

export default async function makeAptRepository(
  repository = path.resolve(process.argv[2] || env("APT_REPO_ROOT", "")),
  suite = process.argv[3] || env("DEB_SUITE", "stable"),
  architecture = process.argv[4] || env("TARGET_ARCH", "amd64"),
  dependencies = {},
) {
  const {
    readEnv = env,
    copy,
    createDirectory,
    list,
    removePath,
    write = writeFile,
    execute = run,
    environment = process.env,
    log = console.log,
  } = dependencies;
  if (!repository) throw new Error("APT repository root is required");
  await buildAptPackageIndex({
    repository,
    suite,
    architecture,
    copy,
    createDirectory,
    list,
    removePath,
    execute,
    write,
  });
  const release = (
    await execute(
      "apt-ftparchive",
      [
        "-o",
        "APT::FTPArchive::Release::Suite=" + suite,
        "-o",
        "APT::FTPArchive::Release::Codename=" + suite,
        "-o",
        "APT::FTPArchive::Release::Architectures=" + architecture,
        "-o",
        "APT::FTPArchive::Release::Components=main",
        "release",
        path.join(repository, "dists", suite),
      ],
      { cwd: repository, capture: true },
    )
  ).stdout;
  const releaseFile = path.join(repository, "dists", suite, "Release");
  await write(releaseFile, release);
  await signAptRelease({ releaseFile, suite, repository, readEnv, execute, environment });
  log("APT repository generated: " + repository);
}
