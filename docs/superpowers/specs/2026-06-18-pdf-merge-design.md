# PDF Merge Design

## Goal

Add a local browser feature that merges multiple uploaded PDF files into one PDF for easier printing.

## User Flow

Users add PDF files through the existing upload/drop zone. The current task list order is the merge order. Users can optionally set a 1-based start and end list number before merging. The merge action generates one PDF and starts a download. If the automatic download is blocked, the page shows a fallback download link.

## Behavior

- Merge the valid PDFs in the selected 1-based list number range.
- Default the start number to `1` and the end number to the current task count.
- Treat the range as inclusive, so `10` to `20` merges list items 10 through 20.
- Name the generated file `{start}-{end}.pdf`.
- Reject ranges where start is below `1`, end is below start, or end is greater than the current task count.
- Preserve each source page's original size, rotation, content, and layout.
- Do not scale, rasterize, crop, impose, booklet-convert, or otherwise reformat pages.
- Use the current task list order. Reordering is out of scope.
- Show a clear error if there are no files or if a PDF cannot be read/merged.
- Keep the existing booklet conversion, per-file download, ZIP download, and task removal behavior unchanged.

## Architecture

Create `src/lib/pdf/mergePdfs.ts` with a small pure merge function. It will load each input with the existing permission-encryption tolerant loader, copy all pages into a new `PDFDocument`, and save the result.

`App.tsx` will own merge UI state, collect task files in the selected list range, call the merge function, create a PDF Blob URL, trigger the download, and show a fallback link. Existing task reducer state does not need a new status because merge is a batch action across the list.

## Error Handling

The merge function throws a user-visible PDF error for empty input, unreadable PDFs, encrypted PDFs that cannot be copied, or browser memory failures. The UI displays the message in the existing batch error area.

## Testing

Unit tests cover:

- PDF files are merged in input order.
- Original page dimensions are preserved.
- Empty input rejects with a readable error.

App tests cover the merge button state and successful merge download path if practical with the existing test setup.
