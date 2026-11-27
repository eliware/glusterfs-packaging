export default function parseWorkflowArguments(argv) {
  const args = new Map();
  for (let index = 2; index < argv.length; index += 1)
    if (argv[index].startsWith("--")) args.set(argv[index].slice(2), argv[++index]);
  const required = (name) => {
    const value = args.get(name);
    if (!value) throw new Error(`missing --${name}`);
    return value;
  };
  return { args, required };
}
