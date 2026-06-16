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
