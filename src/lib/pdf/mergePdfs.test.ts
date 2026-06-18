import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createSamplePdfWithPageSizes } from '../../test/samplePdf';
import { mergePdfs } from './mergePdfs';

describe('mergePdfs', () => {
  it('merges PDF pages in input order', async () => {
    const first = await createSamplePdfWithPageSizes([
      [300, 500],
      [320, 520],
    ]);
    const second = await createSamplePdfWithPageSizes([
      [612, 792],
      [842, 595],
      [400, 400],
    ]);

    const output = await mergePdfs([first, second]);
    const outputDoc = await PDFDocument.load(output);

    expect(outputDoc.getPageCount()).toBe(5);
    expect(getPageSizes(outputDoc)).toEqual([
      [300, 500],
      [320, 520],
      [612, 792],
      [842, 595],
      [400, 400],
    ]);
  });

  it('preserves each source page size', async () => {
    const first = await createSamplePdfWithPageSizes([
      [300, 500],
      [612, 792],
    ]);
    const second = await createSamplePdfWithPageSizes([[842, 595]]);

    const output = await mergePdfs([first, second]);
    const outputDoc = await PDFDocument.load(output);

    expect(getPageSizes(outputDoc)).toEqual([
      [300, 500],
      [612, 792],
      [842, 595],
    ]);
  });

  it('rejects empty input with a readable error', async () => {
    await expect(mergePdfs([])).rejects.toThrow('请先添加至少一个 PDF 文件。');
  });
});

function getPageSizes(doc: PDFDocument): Array<[number, number]> {
  return doc.getPages().map((page) => [Math.round(page.getWidth()), Math.round(page.getHeight())]);
}
