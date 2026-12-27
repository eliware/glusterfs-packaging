import path from "node:path";

export default async function readPublicationRecords({ directory, readJson, readdir }) {
  const records = [];
  const walk = async (current) => {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    for (const entry of entries) {
      const file = path.posix.join(current, entry.name);
      if (entry.isDirectory()) await walk(file);
      else if (entry.name.endsWith(".json")) {
        const item = await readJson(file);
        if (item?.channel && item?.distribution && item?.version) records.push(item);
      }
    }
  };
  await walk(directory);
  return records;
}
