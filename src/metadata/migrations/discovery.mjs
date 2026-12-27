import compareVersions from "./compare-versions.mjs";

export default async function discoverMigrations({ directory, readDirectory }) {
  const names = await readDirectory(directory).catch(() => []);
  return names
    .map((name) => {
      const match = name.match(/^(\d+\.\d+\.\d+)(?:-[0-9A-Za-z.-]+)?\.mjs$/);
      return match ? { name, version: match[1] } : null;
    })
    .filter(Boolean)
    .sort((left, right) => compareVersions(left.version, right.version));
}
