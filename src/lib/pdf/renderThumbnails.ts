import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { getPreviewPageNumbers } from './preview';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export interface PdfThumbnail {
  pageNumber: number;
  dataUrl: string;
}

export async function renderPdfThumbnails(bytes: Uint8Array, maxPages = 4): Promise<PdfThumbnail[]> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });

  try {
    const document = await loadingTask.promise;
    const pageNumbers = getPreviewPageNumbers(document.numPages, maxPages);
    const thumbnails: PdfThumbnail[] = [];

    for (const pageNumber of pageNumbers) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 0.22 });
      const canvas = window.document.createElement('canvas');
      const context = canvas.getContext('2d');

      if (!context) {
        continue;
      }

      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      await page.render({
        canvas,
        canvasContext: undefined,
        viewport,
      }).promise;

      thumbnails.push({
        pageNumber,
        dataUrl: canvas.toDataURL('image/png'),
      });
    }

    return thumbnails;
  } finally {
    await loadingTask.destroy();
  }
}
