export class UserVisiblePdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserVisiblePdfError';
  }
}

const DEFAULT_PDF_ERROR_MESSAGE = '文件无法读取，可能已损坏或受密码保护。';

export function toUserVisiblePdfError(
  error: unknown,
  fallbackMessage = DEFAULT_PDF_ERROR_MESSAGE,
): UserVisiblePdfError {
  if (error instanceof UserVisiblePdfError) {
    return error;
  }

  if (error instanceof Error) {
    const lowerMessage = error.message.toLowerCase();

    if (lowerMessage.includes('encrypted') || lowerMessage.includes('password')) {
      return new UserVisiblePdfError(DEFAULT_PDF_ERROR_MESSAGE);
    }

    if (error.name === 'BookletPlanError') {
      return new UserVisiblePdfError(error.message);
    }
  }

  return new UserVisiblePdfError(fallbackMessage);
}
