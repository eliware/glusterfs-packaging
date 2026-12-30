import uniqueNewest from "./newest.mjs";
export default function selectPreviews(records) {
  return uniqueNewest(
    records.filter((record) => record.package),
    (record) => record.candidate,
  ).slice(0, 30);
}
