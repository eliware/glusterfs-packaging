export default function compactTimestamp(value = new Date()) {
  return new Date(value).toISOString().replace(/[-:.TZ]/g, "");
}
