export class UserVisiblePdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserVisiblePdfError';
  }
}

export function toUserVisiblePdfError(error: unknown): UserVisiblePdfError {
  if (error instanceof UserVisiblePdfError) {
    return error;
  }

  if (error instanceof Error) {
    const lowerMessage = error.message.toLowerCase();

    if (lowerMessage.includes('encrypted') || lowerMessage.includes('password')) {
      return new UserVisiblePdfError('文件无法读取，可能已损坏或受密码保护。');
    }

    if (error.name === 'BookletPlanError') {
      return new UserVisiblePdfError(error.message);
    }
  }

  return new UserVisiblePdfError('文件无法读取，可能已损坏或受密码保护。');
}
