export default function stringifyJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}
