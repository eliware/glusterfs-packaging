export default async function withLogCount(value, read) {
  if (value.log_file) {
    try {
      const contents = await read(value.log_file, "utf8");
      value.log = `${contents.split(/\r?\n/).filter(Boolean).length}`;
    } catch {}
  }
  return value;
}
