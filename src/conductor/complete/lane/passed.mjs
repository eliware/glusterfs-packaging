export default function lanePassed(result) {
  return (
    result.status === "fulfilled" &&
    !["partial", "failed"].includes(result.value.status) &&
    !result.value.image_failures?.length
  );
}
