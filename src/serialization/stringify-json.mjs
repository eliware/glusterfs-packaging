export default function stringifyJson(value, { pretty = true } = {}) {
  return `${JSON.stringify(value, null, pretty ? 2 : 0)}\n`;
}
