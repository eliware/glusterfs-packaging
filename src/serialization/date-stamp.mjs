export default function dateStamp(value = new Date()) {
  return new Date(value).toISOString().slice(0, 10).replaceAll("-", ".");
}
