export default function publicationStateFile(config) {
  return config.publicationStateFile || `${config.outputFile}.pending`;
}
