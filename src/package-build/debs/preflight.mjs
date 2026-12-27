export default async function preflightDebTools({ execute }) {
  for (const tool of ["git", "dpkg-buildpackage", "mk-build-deps", "sha256sum"])
    await execute("which", [tool]);
}
