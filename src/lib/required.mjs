export default function required(value, message) {
  if (!value) throw new Error(message);
  return value;
}
