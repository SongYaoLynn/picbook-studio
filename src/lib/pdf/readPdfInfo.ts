import { PDFDocument } from 'pdf-lib';
import { UserVisiblePdfError, toUserVisiblePdfError } from './pdfErrors';

export interface PdfInfo {
  pageCount: number;
}

export async function readPdfInfo(file: File): Promise<PdfInfo> {
  try {
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    const pageCount = doc.getPageCount();

    if (pageCount < 1) {
      throw new UserVisiblePdfError('这个 PDF 没有可处理的页面。');
    }

    return { pageCount };
  } catch (error) {
    throw toUserVisiblePdfError(error);
  }
}
