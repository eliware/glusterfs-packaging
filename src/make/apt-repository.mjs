import path from "node:path";
import { copyFile, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { env, run } from "../lib.mjs";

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
  const key = readEnv("APT_SIGNING_KEY", readEnv("RPM_SIGNING_KEY", ""));
  if (key) {
    const passphrase = readEnv(
      "APT_SIGNING_PASSPHRASE_FILE",
      readEnv("RPM_SIGNING_PASSPHRASE_FILE", ""),
    );
    const extra = passphrase
      ? ["--no-tty", "--pinentry-mode", "loopback", "--passphrase-file", passphrase]
      : ["--no-tty", "--pinentry-mode", "loopback"];
    const signingEnv = { ...environment };
    delete signingEnv.GPG_TTY;
    await execute(
      "gpg",
      [
        "--batch",
        "--yes",
        ...extra,
        "--clearsign",
        "--local-user",
        key,
        "--output",
        path.join(repository, "dists", suite, "InRelease"),
        releaseFile,
      ],
      { env: signingEnv },
    );
    await execute(
      "gpg",
      [
        "--batch",
        "--yes",
        ...extra,
        "--armor",
        "--detach-sign",
        "--local-user",
        key,
        "--output",
        path.join(repository, "dists", suite, "Release.gpg"),
        releaseFile,
      ],
      { env: signingEnv },
    );
  }
  log("APT repository generated: " + repository);
}
