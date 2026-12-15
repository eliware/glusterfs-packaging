export default function createMetadataCheck(readMetadataFile, failures) {
  return async (file, label, required) => {
    try {
      const document = await readMetadataFile(file, {
        label,
        required,
      });
      const documentRunId = document.run_id || document.record?.run_id;
      if (!documentRunId) failures.push(`${label}: missing run_id`);
      return document;
    } catch (error) {
      failures.push(`${label}: ${error.message}`);
      return null;
    }
  };
}
