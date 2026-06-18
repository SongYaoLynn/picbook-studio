import { UserVisiblePdfError, toUserVisiblePdfError } from './pdfErrors';
import { loadPdfDocumentAllowingPermissionEncryption } from './loadPdfDocument';

export interface PdfInfo {
  pageCount: number;
}

export async function readPdfInfo(file: File): Promise<PdfInfo> {
  try {
    const bytes = await file.arrayBuffer();
    const doc = await loadPdfDocumentAllowingPermissionEncryption(bytes);
    const pageCount = doc.getPageCount();

    if (pageCount < 1) {
      throw new UserVisiblePdfError('这个 PDF 没有可处理的页面。');
    }

    return { pageCount };
  } catch (error) {
    throw toUserVisiblePdfError(error);
  }
}
