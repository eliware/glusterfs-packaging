export default async function verifyRpmPackages({ rpmFiles, versionDir, execute }) {
  for (const file of rpmFiles) {
    const result = await execute(
      "rpm",
      [
        ...(process.env.GNUPGHOME === "/run/signing/gnupg"
          ? ["--dbpath", "/run/signing/rpmdb"]
          : []),
        "--checksig",
        "--verbose",
        file,
      ],
      {
        cwd: versionDir,
        capture: true,
      },
    );
    const verification = `${result.stdout}\n${result.stderr}`;
    if (!/Signature.*:\s+OK/.test(verification))
      throw new Error(`RPM signature missing or invalid: ${file}`);
  }
}
