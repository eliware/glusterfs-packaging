export default async function preflightDebTools({ execute }) {
  for (const tool of ["git", "dpkg-buildpackage", "dpkg-checkbuilddeps", "sha256sum"])
    await execute("which", [tool]);
}
