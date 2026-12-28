import selectStableRecord from "./stable-record.mjs";
import selectPreviewRecords from "./preview-records.mjs";

export default function selectCatalogRecords({ stableRecords, previewRecords }) {
  return {
    stable: selectStableRecord(stableRecords),
    previews: selectPreviewRecords(previewRecords),
  };
}
