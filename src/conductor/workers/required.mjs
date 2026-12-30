export default function required(worker, name, index) {
  const value = worker[name];
  if (typeof value !== "string" || !value.trim())
    throw new Error(`worker ${index + 1} requires ${name}`);
  return value.trim();
}
