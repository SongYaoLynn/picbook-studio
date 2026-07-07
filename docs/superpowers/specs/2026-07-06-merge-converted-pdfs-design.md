# Merge Converted PDFs Design

## Goal

Add a direct local action that merges all successfully converted booklet PDFs into one downloadable PDF.

## User Flow

Users add one or more PDF files and convert them with the existing booklet workflow. After at least one task has a converted output, the user can click `合并转换结果`. The app merges the converted outputs in the current task list order, starts a download, and shows the same fallback download link pattern used by ZIP and source-PDF merge actions.

## Behavior

- Keep the existing `合并 PDF` button unchanged; it continues to merge the original imported PDFs by selected range.
- Add a separate `合并转换结果` button for converted outputs only.
- Enable `合并转换结果` only when at least one task has both `outputBlob` and `outputFileName`.
- Merge converted outputs in current task list order.
- Skip tasks that have not completed conversion or do not have an output blob.
- Use the existing `mergePdfs` implementation so page sizes and PDF content are copied without extra rasterization or booklet transformation.
- Name the generated file from the first converted output, the converted result count, and a timestamp.
- Reuse the existing batch status, error, download-trigger, and fallback-link patterns.
- Clear stale merged/download links when files, settings, tasks, or batch actions change.

## Architecture

Extend `src/lib/download/fileNames.ts` with `buildMergedPdfFileName(outputFileNames, mergedAt)` so naming can be tested separately and reused by the UI. The helper will sanitize and shorten the first converted output's base name in the same style as ZIP names, then return a `.pdf` filename.

Update `src/App.tsx` with a second merge handler that collects converted task blobs, converts each blob to `Uint8Array`, calls `mergePdfs`, creates a PDF Blob URL, triggers the download, and stores the fallback link in the existing `mergedDownload` state. Existing source-PDF range merge state remains separate.

## Error Handling

If no converted outputs are available, the button is disabled. If a converted blob cannot be read or merged, the existing batch error area shows the readable message from `getReadableErrorMessage`.

## Testing

- File-name tests cover single, multiple, empty, unsafe, and long converted output names.
- App tests cover converting two tasks, clicking `合并转换结果`, verifying `mergePdfs` receives the converted bytes in task order, and verifying the fallback download filename.
- Existing source-PDF merge tests must continue to pass.
