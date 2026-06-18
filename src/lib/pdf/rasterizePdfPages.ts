const PRINT_RASTER_SCALE = 2.5;

export interface RasterizedPdfPage {
  pageNumber: number;
  imageBytes: Uint8Array;
  width: number;
  height: number;
}

export type RasterizePdfPages = (
  bytes: Uint8Array,
  pageNumbers: number[],
) => Promise<Map<number, RasterizedPdfPage>>;

export async function rasterizePdfPages(
  bytes: Uint8Array,
  pageNumbers: number[],
): Promise<Map<number, RasterizedPdfPage>> {
  const [pdfjsLib, { default: pdfjsWorkerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });

  try {
    const document = await loadingTask.promise;
    const rasterizedPages = new Map<number, RasterizedPdfPage>();

    for (const pageNumber of pageNumbers) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: PRINT_RASTER_SCALE });
      const canvas = window.document.createElement('canvas');
      const context = canvas.getContext('2d');

      if (!context) {
        throw new Error('Canvas 2D context is unavailable.');
      }

      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      await page.render({
        canvas,
        viewport,
      }).promise;

      rasterizedPages.set(pageNumber, {
        pageNumber,
        imageBytes: await canvasToPngBytes(canvas),
        width: canvas.width,
        height: canvas.height,
      });
    }

    return rasterizedPages;
  } finally {
    await loadingTask.destroy();
  }
}

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not encode rasterized PDF page.'));
        return;
      }

      blob
        .arrayBuffer()
        .then((buffer) => resolve(new Uint8Array(buffer)))
        .catch(reject);
    }, 'image/png');
  });
}
