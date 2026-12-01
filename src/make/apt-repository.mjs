import path from "node:path";
import { copyFile, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { env, run } from "../lib.mjs";
import signAptRelease from "../sign/apt/release.mjs";

export default async function makeAptRepository(
  repository = path.resolve(process.argv[2] || env("APT_REPO_ROOT", "")),
  suite = process.argv[3] || env("DEB_SUITE", "stable"),
  architecture = process.argv[4] || env("TARGET_ARCH", "amd64"),
  dependencies = {},
) {
  const {
    readEnv = env,
    copy = copyFile,
    createDirectory = mkdir,
    list = readdir,
    removePath = rm,
    write = writeFile,
    execute = run,
    environment = process.env,
    log = console.log,
  } = dependencies;
  if (!repository) throw new Error("APT repository root is required");
  const pool = path.join(repository, "pool/main/g/glusterfs");
  const binary = path.join(repository, "dists", suite, "main", "binary-" + architecture);
  await createDirectory(pool, { recursive: true });
  await createDirectory(binary, { recursive: true });
  for (const file of await list(repository)) {
    if (!file.endsWith(".deb")) continue;
    await copy(path.join(repository, file), path.join(pool, file));
    await removePath(path.join(repository, file));
  }
  const packages = (
    await execute("dpkg-scanpackages", ["pool", "/dev/null"], {
      cwd: repository,
      capture: true,
    })
  ).stdout;
  const packagesFile = path.join(binary, "Packages");
  await write(packagesFile, packages);
  await execute("sh", [
    "-c",
    'gzip -9 -c -- "$1" > "$2"',
    "gzip",
    packagesFile,
    `${packagesFile}.gz`,
  ]);
  await execute("sh", ["-c", 'xz -9 -c -- "$1" > "$2"', "xz", packagesFile, `${packagesFile}.xz`]);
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
