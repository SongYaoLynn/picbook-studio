import { PDFDocument, type LoadOptions } from 'pdf-lib';

export async function loadPdfDocumentAllowingPermissionEncryption(
  input: ArrayBuffer | Uint8Array,
  options: LoadOptions = {},
): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(input, options);
  } catch (error) {
    if (!options.ignoreEncryption && isEncryptedPdfError(error)) {
      return await PDFDocument.load(input, { ...options, ignoreEncryption: true });
    }

    throw error;
  }
}

export function isEncryptedPdfError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const lowerMessage = error.message.toLowerCase();

  return lowerMessage.includes('encrypted') || lowerMessage.includes('password');
}
