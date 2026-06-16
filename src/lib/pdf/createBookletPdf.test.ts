import { PDFDict, PDFDocument, PDFName, degrees } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createSamplePdf, createSamplePdfWithBlankPage } from '../../test/samplePdf';
import { A4_LANDSCAPE } from '../booklet/layout';
import { createBookletPdf } from './createBookletPdf';
import { readPdfInfo } from './readPdfInfo';

describe('readPdfInfo', () => {
  it('reads the page count from a PDF', async () => {
    const bytes = await createSamplePdf(3);

    await expect(readPdfInfo(new File([bytes], 'sample.pdf', { type: 'application/pdf' }))).resolves.toEqual({
      pageCount: 3,
    });
  });
});

describe('createBookletPdf', () => {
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
});

function countPageXObjects(page: ReturnType<PDFDocument['getPage']>): number {
  const resources = page.node.Resources();
  const xObjects = resources?.lookupMaybe(PDFName.XObject, PDFDict);

  return xObjects?.keys().length ?? 0;
}
