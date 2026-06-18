import { PDFDocument } from 'pdf-lib';
import { loadPdfDocumentAllowingPermissionEncryption } from './loadPdfDocument';
import { toUserVisiblePdfError, UserVisiblePdfError } from './pdfErrors';

const EMPTY_INPUT_MESSAGE = '请先添加至少一个 PDF 文件。';
const MERGE_ERROR_MESSAGE = '合并失败，可能是文件过大或浏览器内存不足。请尝试减少文件数量后重试。';

export async function mergePdfs(inputs: Array<ArrayBuffer | Uint8Array>): Promise<Uint8Array> {
  try {
    if (inputs.length === 0) {
      throw new UserVisiblePdfError(EMPTY_INPUT_MESSAGE);
    }

    const outputDoc = await PDFDocument.create();

    for (const input of inputs) {
      const sourceDoc = await loadPdfDocumentAllowingPermissionEncryption(input);
      const pageIndices = sourceDoc.getPageIndices();
      const copiedPages = await outputDoc.copyPages(sourceDoc, pageIndices);

      copiedPages.forEach((page) => outputDoc.addPage(page));
    }

    return await outputDoc.save();
  } catch (error) {
    throw toUserVisiblePdfError(error, MERGE_ERROR_MESSAGE);
  }
}
