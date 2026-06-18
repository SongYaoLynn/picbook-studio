import type { BookletPlan, BookletSettings } from '../../types/booklet';
import type { PdfThumbnail } from '../pdf/renderThumbnails';

export type TaskStatus = 'pending' | 'reading' | 'ready' | 'converting' | 'completed' | 'failed';

export interface ConversionTask {
  id: string;
  file: File;
  fileName: string;
  status: TaskStatus;
  settings: BookletSettings;
  pdfPageCount?: number;
  logicalPageCount?: number;
  originalPageCount?: number;
  paddingPageCount?: number;
  paddedPageCount?: number;
  outputPageCount?: number;
  plan?: BookletPlan;
  outputBlob?: Blob;
  downloadUrl?: string;
  outputFileName?: string;
  thumbnails?: PdfThumbnail[];
  errorMessage?: string;
}
