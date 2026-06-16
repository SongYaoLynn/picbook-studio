import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createSamplePdf } from '../../test/samplePdf';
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
});
