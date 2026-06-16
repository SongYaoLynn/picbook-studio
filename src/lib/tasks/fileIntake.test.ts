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

  it('keeps files with a .pdf suffix even when MIME type is missing or different', () => {
    const emptyTypePdf = new File(['pdf'], 'empty-type.pdf', { type: '' });
    const differentTypePdf = new File(['pdf'], 'different-type.pdf', { type: 'application/octet-stream' });
    const text = new File(['txt'], 'notes.txt', { type: 'text/plain' });

    expect(filterPdfFiles([emptyTypePdf, differentTypePdf, text])).toEqual({
      accepted: [emptyTypePdf, differentTypePdf],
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
