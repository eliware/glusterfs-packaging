export default function env(name, fallback = "") {
  return process.env[name] ?? fallback;
}
