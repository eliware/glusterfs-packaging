export default async function compressAptPackageIndex({ packagesFile, execute }) {
  await execute("sh", [
    "-c",
    'gzip -9 -c -- "$1" > "$2"',
    "gzip",
    packagesFile,
    `${packagesFile}.gz`,
  ]);
  await execute("sh", ["-c", 'xz -9 -c -- "$1" > "$2"', "xz", packagesFile, `${packagesFile}.xz`]);
}
