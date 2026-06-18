import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createSampleMixedSpreadPdf } from '../../test/samplePdf';
import { createBookletPlanForSourcePages, getLogicalSourcePages } from './pageSource';

describe('getLogicalSourcePages', () => {
  it('keeps physical PDF pages unchanged by default', async () => {
    const pdfBytes = await createSampleMixedSpreadPdf();

    const pages = await getLogicalSourcePages(pdfBytes, defaultBookletSettings);

    expect(pages.map((page) => page.sourcePageIndex)).toEqual([0, 1, 2]);
    expect(pages.map((page) => page.sourcePart)).toEqual(['full', 'full', 'full']);
    expect(pages.map((page) => Math.round(page.width))).toEqual([800, 300, 800]);
  });

  it('splits wide PDF pages into left and right logical book pages', async () => {
    const pdfBytes = await createSampleMixedSpreadPdf();

    const pages = await getLogicalSourcePages(pdfBytes, {
      ...defaultBookletSettings,
      pageSourceMode: 'split-wide-pages',
    });

    expect(pages.map((page) => [page.sourcePageIndex, page.sourcePart])).toEqual([
      [0, 'left'],
      [0, 'right'],
      [1, 'full'],
      [2, 'left'],
      [2, 'right'],
    ]);
    expect(pages.map((page) => Math.round(page.width))).toEqual([400, 400, 300, 400, 400]);
    expect(pages.map((page) => Math.round(page.height))).toEqual([500, 500, 500, 500, 500]);
  });

  it('keeps the cover spread at the outside when splitting mixed saddle-stitch PDFs', async () => {
    const pdfBytes = await createSampleMixedSaddleStitchPdf();

    const pages = await getLogicalSourcePages(pdfBytes, {
      ...defaultBookletSettings,
      pageSourceMode: 'split-wide-pages',
    });

    expect(pages.map((page) => [page.sourcePageIndex, page.sourcePart])).toEqual([
      [0, 'right'],
      [1, 'left'],
      [2, 'full'],
      [3, 'left'],
      [3, 'right'],
      [4, 'left'],
      [4, 'right'],
      [5, 'full'],
      [1, 'right'],
      [0, 'left'],
    ]);
  });
});

describe('createBookletPlanForSourcePages', () => {
  it('uses logical book pages when calculating saddle-stitch pagination', async () => {
    const pdfBytes = await createSampleMixedSpreadPdf();
    const pages = await getLogicalSourcePages(pdfBytes, {
      ...defaultBookletSettings,
      pageSourceMode: 'split-wide-pages',
    });

    const plan = createBookletPlanForSourcePages(pages, defaultBookletSettings);

    expect(plan.originalPageCount).toBe(5);
    expect(plan.paddingPageCount).toBe(3);
    expect(plan.outputPageCount).toBe(4);
    expect(plan.spreads.map((spread) => [spread.left.sourcePageNumber, spread.right.sourcePageNumber])).toEqual([
      [null, 1],
      [2, null],
      [null, 3],
      [4, 5],
    ]);
  });

  it('creates the expected saddle-stitch spreads for mixed cover, spread, and single pages', async () => {
    const pdfBytes = await createSampleWakingUpLikePdf();
    const pages = await getLogicalSourcePages(pdfBytes, {
      ...defaultBookletSettings,
      pageSourceMode: 'split-wide-pages',
    });

    const plan = createBookletPlanForSourcePages(pages, defaultBookletSettings);
    const sourceSlots = plan.spreads.map((spread) => [
      describeLogicalPage(pages, spread.left.sourcePageNumber),
      describeLogicalPage(pages, spread.right.sourcePageNumber),
      spread.rotate,
    ]);

    expect(plan.originalPageCount).toBe(20);
    expect(plan.paddingPageCount).toBe(0);
    expect(plan.outputPageCount).toBe(10);
    expect(sourceSlots).toEqual([
      ['pdf1:left', 'pdf1:right', false],
      ['pdf2:left', 'pdf2:right', true],
      ['pdf11:full', 'pdf3:full', false],
      ['pdf4:left', 'pdf10:right', true],
      ['pdf10:left', 'pdf4:right', false],
      ['pdf5:left', 'pdf9:right', true],
      ['pdf9:left', 'pdf5:right', false],
      ['pdf6:left', 'pdf8:right', true],
      ['pdf8:left', 'pdf6:right', false],
      ['pdf7:left', 'pdf7:right', true],
    ]);
  });
});

async function createSampleMixedSaddleStitchPdf(): Promise<Uint8Array<ArrayBuffer>> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();

  doc.addPage([800, 500]);
  doc.addPage([800, 500]);
  doc.addPage([300, 500]);
  doc.addPage([800, 500]);
  doc.addPage([800, 500]);
  doc.addPage([300, 500]);

  return new Uint8Array(await doc.save());
}

async function createSampleWakingUpLikePdf(): Promise<Uint8Array<ArrayBuffer>> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const pageSizes: Array<[number, number]> = [
    [800, 500],
    [800, 500],
    [300, 500],
    [800, 500],
    [800, 500],
    [800, 500],
    [800, 500],
    [800, 500],
    [800, 500],
    [800, 500],
    [300, 500],
  ];

  for (const size of pageSizes) {
    doc.addPage(size);
  }

  return new Uint8Array(await doc.save());
}

function describeLogicalPage(
  pages: Awaited<ReturnType<typeof getLogicalSourcePages>>,
  pageNumber: number | null,
): string | null {
  if (pageNumber === null) {
    return null;
  }

  const page = pages[pageNumber - 1];
  return `pdf${page.sourcePageIndex + 1}:${page.sourcePart}`;
}
