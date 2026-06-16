import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createTasksFromFiles, filterPdfFiles } from './fileIntake';

describe('filterPdfFiles', () => {
  it('keeps PDFs and reports skipped files', () => {
    const pdf = new File(['pdf'], 'book.pdf', { type: 'application/pdf' });
    const text = new File(['txt'], 'notes.txt', { type: 'text/plain' });

    expect(filterPdfFiles([pdf, text])).toEqual({
      accepted: [pdf],
      rejected: [{ fileName: 'notes.txt', reason: '这个文件不是 PDF，已跳过。' }],
    });
  });
});

describe('createTasksFromFiles', () => {
  it('creates pending tasks with default settings', () => {
    const pdf = new File(['pdf'], 'book.pdf', { type: 'application/pdf' });
    const tasks = createTasksFromFiles([pdf], defaultBookletSettings);

    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      file: pdf,
      fileName: 'book.pdf',
      status: 'pending',
      settings: defaultBookletSettings,
    });
    expect(tasks[0].id).toMatch(/^task-/);
  });
});
