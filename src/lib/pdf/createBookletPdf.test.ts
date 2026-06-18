import { PDFDict, PDFDocument, PDFName, degrees } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createSampleMixedSpreadPdf, createSamplePdf, createSamplePdfWithBlankPage } from '../../test/samplePdf';
import { A4_LANDSCAPE } from '../booklet/layout';
import { createBookletPdf } from './createBookletPdf';
import { readPdfInfo } from './readPdfInfo';

describe('readPdfInfo', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads the page count from a PDF', async () => {
    const bytes = await createSamplePdf(3);

    await expect(readPdfInfo(new File([bytes], 'sample.pdf', { type: 'application/pdf' }))).resolves.toEqual({
      pageCount: 3,
    });
  });

  it('reads page counts from permission-encrypted PDFs', async () => {
    const bytes = await createSamplePdf(3);
    const originalLoad = PDFDocument.load.bind(PDFDocument);

    vi.spyOn(PDFDocument, 'load').mockImplementation(async (input, options) => {
      if (!options?.ignoreEncryption) {
        throw new Error('Input document to `PDFDocument.load` is encrypted.');
      }

      return originalLoad(input, options);
    });

    await expect(readPdfInfo(new File([bytes], 'encrypted.pdf', { type: 'application/pdf' }))).resolves.toEqual({
      pageCount: 3,
    });
  });
});

describe('createBookletPdf', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates A4 landscape output pages with even pages rotated', async () => {
    const input = await createSamplePdf(8);
    const output = await createBookletPdf(input, defaultBookletSettings);
    const outputDoc = await PDFDocument.load(output);

    expect(outputDoc.getPageCount()).toBe(4);
    expect(outputDoc.getPage(0).getWidth()).toBeCloseTo(A4_LANDSCAPE.width, 2);
    expect(outputDoc.getPage(0).getHeight()).toBeCloseTo(A4_LANDSCAPE.height, 2);
    expect(outputDoc.getPages().map((page) => page.getRotation().angle)).toEqual([0, 180, 0, 180]);
  });

  it('draws source pages into the booklet output', async () => {
    const input = await createSamplePdf(8);
    const output = await createBookletPdf(input, defaultBookletSettings);
    const outputDoc = await PDFDocument.load(output);
    const emptyDoc = await PDFDocument.create();

    for (const rotation of [0, 180, 0, 180]) {
      const page = emptyDoc.addPage([A4_LANDSCAPE.width, A4_LANDSCAPE.height]);
      page.setRotation(degrees(rotation));
    }

    const emptyOutput = new Uint8Array(await emptyDoc.save());

    expect(outputDoc.getPages().map(countPageXObjects)).toEqual([2, 2, 2, 2]);
    expect(output.byteLength).toBeGreaterThan(emptyOutput.byteLength * 2);
  });

  it('converts inputs that contain a real blank source page', async () => {
    const input = await createSamplePdfWithBlankPage();
    const output = await createBookletPdf(input, defaultBookletSettings);
    const outputDoc = await PDFDocument.load(output);

    expect(outputDoc.getPageCount()).toBe(2);
    expect(output.byteLength).toBeGreaterThan(input.byteLength);
  });

  it('supports fill mode conversion', async () => {
    const input = await createSamplePdf(8);
    const output = await createBookletPdf(input, {
      ...defaultBookletSettings,
      scalingMode: 'fill',
    });
    const outputDoc = await PDFDocument.load(output);

    expect(outputDoc.getPageCount()).toBe(4);
    expect(outputDoc.getPage(0).getWidth()).toBeCloseTo(A4_LANDSCAPE.width, 2);
    expect(outputDoc.getPage(0).getHeight()).toBeCloseTo(A4_LANDSCAPE.height, 2);
  });

  it('auto-pads non-multiple-of-four inputs', async () => {
    const input = await createSamplePdf(5);
    const output = await createBookletPdf(input, defaultBookletSettings);
    const outputDoc = await PDFDocument.load(output);

    expect(outputDoc.getPageCount()).toBe(4);
  });

  it('splits wide source pages before creating saddle-stitch booklet output', async () => {
    const input = await createSampleMixedSpreadPdf();
    const output = await createBookletPdf(input, {
      ...defaultBookletSettings,
      pageSourceMode: 'split-wide-pages',
    });
    const outputDoc = await PDFDocument.load(output);

    expect(outputDoc.getPageCount()).toBe(4);
    expect(outputDoc.getPages().map((page) => page.getRotation().angle)).toEqual([0, 180, 0, 180]);
    expect(outputDoc.getPages().map(countPageXObjects)).toEqual([1, 1, 1, 2]);
  });

  it('rejects strict mode for non-multiple-of-four inputs', async () => {
    const input = await createSamplePdf(5);

    await expect(
      createBookletPdf(input, {
        ...defaultBookletSettings,
        paddingMode: 'strict',
      }),
    ).rejects.toThrow('严格模式下，PDF 页数必须是 4 的倍数。');
  });

  it('maps unknown generation failures to the conversion fallback message', async () => {
    await expect(createBookletPdf(new Uint8Array([1, 2, 3]), defaultBookletSettings)).rejects.toThrow(
      '处理失败，可能是文件过大或浏览器内存不足。请尝试单独处理该文件。',
    );
  });

  it('falls back to rasterized pages for permission-encrypted PDFs', async () => {
    const input = await createSamplePdf(4);
    const originalLoad = PDFDocument.load.bind(PDFDocument);
    const rasterizePdfPages = vi.fn(async (_bytes: Uint8Array, pageNumbers: number[]) => {
      return new Map(
        pageNumbers.map((pageNumber) => [
          pageNumber,
          {
          pageNumber,
            imageBytes: TRANSPARENT_PNG_BYTES,
            width: 300,
            height: 500,
          },
        ]),
      );
    });

    vi.spyOn(PDFDocument, 'load').mockImplementation(async (source, options) => {
      if (source === input && !options?.ignoreEncryption) {
        throw new Error('Input document to `PDFDocument.load` is encrypted.');
      }

      const doc = await originalLoad(source, options);

      if (source === input && options?.ignoreEncryption) {
        Object.defineProperty(doc, 'isEncrypted', { value: true });
      }

      return doc;
    });
    vi.spyOn(PDFDocument.prototype, 'embedPages').mockRejectedValueOnce(
      new Error('Unknown compression method in flate stream.'),
    );

    const output = await createBookletPdf(input, defaultBookletSettings, { rasterizePdfPages });
    const outputDoc = await PDFDocument.load(output);

    expect(rasterizePdfPages).toHaveBeenNthCalledWith(1, input, [4, 1]);
    expect(rasterizePdfPages).toHaveBeenNthCalledWith(2, input, [2, 3]);
    expect(outputDoc.getPageCount()).toBe(2);
    expect(outputDoc.getPages().map((page) => page.getRotation().angle)).toEqual([0, 180]);
    expect(outputDoc.getPages().map(countPageXObjects)).toEqual([2, 2]);
  });

  it('rasterizes permission-encrypted PDFs before save-time page decoding can fail', async () => {
    const input = await createSamplePdf(4);
    const originalLoad = PDFDocument.load.bind(PDFDocument);
    const rasterizePdfPages = vi.fn(async (_bytes: Uint8Array, pageNumbers: number[]) => {
      return new Map(
        pageNumbers.map((pageNumber) => [
          pageNumber,
          {
          pageNumber,
            imageBytes: TRANSPARENT_PNG_BYTES,
            width: 300,
            height: 500,
          },
        ]),
      );
    });

    vi.spyOn(PDFDocument, 'load').mockImplementation(async (source, options) => {
      if (source === input && !options?.ignoreEncryption) {
        throw new Error('Input document to `PDFDocument.load` is encrypted.');
      }

      const doc = await originalLoad(source, options);

      if (source === input && options?.ignoreEncryption) {
        Object.defineProperty(doc, 'isEncrypted', { value: true });
      }

      return doc;
    });

    const output = await createBookletPdf(input, defaultBookletSettings, { rasterizePdfPages });
    const outputDoc = await PDFDocument.load(output);

    expect(rasterizePdfPages).toHaveBeenNthCalledWith(1, input, [4, 1]);
    expect(rasterizePdfPages).toHaveBeenNthCalledWith(2, input, [2, 3]);
    expect(outputDoc.getPageCount()).toBe(2);
    expect(outputDoc.getPages().map(countPageXObjects)).toEqual([2, 2]);
  });
});

const TRANSPARENT_PNG_BYTES = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/azkCDYAAAAASUVORK5CYII='),
  (character) => character.charCodeAt(0),
);

function countPageXObjects(page: ReturnType<PDFDocument['getPage']>): number {
  const resources = page.node.Resources();
  const xObjects = resources?.lookupMaybe(PDFName.XObject, PDFDict);

  return xObjects?.keys().length ?? 0;
}
