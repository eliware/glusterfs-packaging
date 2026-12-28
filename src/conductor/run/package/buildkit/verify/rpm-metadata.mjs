import path from "node:path";
import isGlusterPackageName from "./package/name.mjs";

function expectedRpmVersion(packageVersion) {
  const rolling = /^(\d{4}\.\d{2}\.\d{2})-0\.git([a-f0-9]+)$/i.exec(packageVersion);
  if (rolling) return { version: rolling[1], release: `0.git${rolling[2]}` };
  if (/^\d+\.\d+(?:\.\d+)?$/.test(packageVersion)) return { version: packageVersion, release: "0" };
  throw new Error("RPM package version does not match the requested lane");
}

export default async function verifyRpmMetadata({ root, files, lane, run }) {
  const expected = expectedRpmVersion(lane.packageVersion);
  const packages = files.filter(({ name }) => name.endsWith(".rpm"));
  if (!packages.length) throw new Error("RPM output has no packages");
  for (const file of packages) {
    const query = await run(
      "rpm",
      [
        "-qp",
        "--queryformat",
        "%{NAME}\n%{VERSION}\n%{RELEASE}\n%{ARCH}\n%{OS}\n",
        path.join(root, file.name),
      ],
      { capture: true, timeout: 30_000 },
    );
    const [name, version, release, architecture, operatingSystem] = query.stdout
      .trimEnd()
      .split("\n");
    if (!isGlusterPackageName(name))
      throw new Error("RPM package identity does not match GlusterFS");
    if (version !== expected.version || release !== expected.release)
      throw new Error("RPM package version does not match the requested lane");
    if (architecture !== "x86_64" || operatingSystem !== "linux")
      throw new Error("RPM package platform does not match the requested lane");
  }
}
