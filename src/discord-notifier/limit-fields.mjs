import truncateDiscord from "./truncate.mjs";
const FIELD_VALUE_LIMIT = 1024;
const FIELD_NAME_LIMIT = 256;
const EMBED_SAFETY_LIMIT = 5900;
function splitField({ name, value, inline = true }) {
  const safeName = truncateDiscord(name, FIELD_NAME_LIMIT);
  const lines = String(value ?? "").split("\n");
  const chunks = [];
  let current = "";
  for (const line of lines) {
    const safeLine = truncateDiscord(line, FIELD_VALUE_LIMIT);
    const candidate = current ? `${current}\n${safeLine}` : safeLine;
    if (candidate.length > FIELD_VALUE_LIMIT && current) {
      chunks.push(current);
      current = safeLine;
    } else current = candidate;
  }
  if (current || !chunks.length) chunks.push(current);
  return chunks.map((chunk, index) => {
    const suffix = `(${index + 1}/${chunks.length})`;
    const name =
      chunks.length > 1
        ? `${truncateDiscord(safeName, FIELD_NAME_LIMIT - suffix.length - 1)} ${suffix}`
        : safeName;
    return { name, value: chunk, inline };
  });
}
export default function limitDiscordFields(fields, baseCharacterCount = 0) {
  const expanded = fields.flatMap(splitField);
  const output = [];
  let used = baseCharacterCount;
  for (const field of expanded.slice(0, 25)) {
    const remaining = EMBED_SAFETY_LIMIT - used - field.name.length;
    if (remaining <= 1) break;
    const value = truncateDiscord(field.value, Math.min(FIELD_VALUE_LIMIT, remaining));
    output.push({ ...field, value });
    used += field.name.length + value.length;
  }
  return output;
}
