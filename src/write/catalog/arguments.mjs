export default function parseCatalogArguments(argv) {
  const args = new Map();
  for (let index = 2; index < argv.length; index += 1) {
    const option = argv[index];
    if (!option.startsWith("--")) throw new Error(`unexpected argument: ${option}`);
    const name = option.slice(2);
    const value = argv[++index];
    if (!value || value.startsWith("--")) throw new Error(`missing value for --${name}`);
    if (args.has(name)) throw new Error(`duplicate option: --${name}`);
    args.set(name, value);
  }
  const required = (key) => {
    const value = args.get(key);
    if (!value) throw new Error(`missing --${key}`);
    return value;
  };
  return { args, required };
}
