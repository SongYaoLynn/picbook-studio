import type { BookletSettings } from '../../types/booklet';
import type { ConversionTask } from './taskTypes';

export interface RejectedFile {
  fileName: string;
  reason: string;
}

export interface FilteredFiles {
  accepted: File[];
  rejected: RejectedFile[];
}

export function filterPdfFiles(files: File[]): FilteredFiles {
  const accepted: File[] = [];
  const rejected: RejectedFile[] = [];

  for (const file of files) {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      accepted.push(file);
    } else {
      rejected.push({
        fileName: file.name,
        reason: '这个文件不是 PDF，已跳过。',
      });
    }
  }

  return { accepted, rejected };
}

export function createTasksFromFiles(files: File[], settings: BookletSettings): ConversionTask[] {
  return files.map((file) => ({
    id: `task-${crypto.randomUUID()}`,
    file,
    fileName: file.name,
    status: 'pending',
    settings,
  }));
}
