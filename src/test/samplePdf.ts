import { PDFDocument, rgb } from 'pdf-lib';

export async function createSamplePdf(pageCount: number): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create();

  for (let index = 0; index < pageCount; index += 1) {
    const page = doc.addPage([300, 500]);
    page.drawText(`Page ${index + 1}`, {
      x: 40,
      y: 430,
      size: 32,
      color: rgb(0.1, 0.1, 0.1),
    });
  }

  return new Uint8Array(await doc.save());
}

export async function createSamplePdfWithBlankPage(): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create();

  const firstPage = doc.addPage([300, 500]);
  firstPage.drawText('Page 1', {
    x: 40,
    y: 430,
    size: 32,
    color: rgb(0.1, 0.1, 0.1),
  });

  doc.addPage([300, 500]);

  const thirdPage = doc.addPage([300, 500]);
  thirdPage.drawText('Page 3', {
    x: 40,
    y: 430,
    size: 32,
    color: rgb(0.1, 0.1, 0.1),
  });

  const fourthPage = doc.addPage([300, 500]);
  fourthPage.drawText('Page 4', {
    x: 40,
    y: 430,
    size: 32,
    color: rgb(0.1, 0.1, 0.1),
  });

  return new Uint8Array(await doc.save());
}

export async function createSamplePdfWithPageSizes(
  pageSizes: Array<[number, number]>,
): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create();

  pageSizes.forEach(([width, height], index) => {
    const page = doc.addPage([width, height]);
    page.drawText(`Sized page ${index + 1}`, {
      x: 40,
      y: Math.max(40, height - 70),
      size: 24,
      color: rgb(0.1, 0.1, 0.1),
    });
  });

  return new Uint8Array(await doc.save());
}

export async function createSampleMixedSpreadPdf(): Promise<Uint8Array<ArrayBuffer>> {
  const doc = await PDFDocument.create();

  const firstSpread = doc.addPage([800, 500]);
  firstSpread.drawText('Back', { x: 60, y: 430, size: 28, color: rgb(0.1, 0.1, 0.1) });
  firstSpread.drawText('Cover', { x: 460, y: 430, size: 28, color: rgb(0.1, 0.1, 0.1) });

  const titlePage = doc.addPage([300, 500]);
  titlePage.drawText('Title', { x: 80, y: 430, size: 28, color: rgb(0.1, 0.1, 0.1) });

  const bodySpread = doc.addPage([800, 500]);
  bodySpread.drawText('Page 2', { x: 60, y: 430, size: 28, color: rgb(0.1, 0.1, 0.1) });
  bodySpread.drawText('Page 3', { x: 460, y: 430, size: 28, color: rgb(0.1, 0.1, 0.1) });

  return new Uint8Array(await doc.save());
}
