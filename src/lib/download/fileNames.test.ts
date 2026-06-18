import { describe, expect, it } from 'vitest';
import { buildOutputFileName, buildZipFileName } from './fileNames';

describe('buildOutputFileName', () => {
  it('adds a booklet suffix before the extension', () => {
    expect(buildOutputFileName('绘本.pdf')).toBe('绘本-booklet.pdf');
  });

  it('handles names without an extension', () => {
    expect(buildOutputFileName('绘本')).toBe('绘本-booklet.pdf');
  });

  it('removes uppercase PDF extensions', () => {
    expect(buildOutputFileName('Story.PDF')).toBe('Story-booklet.pdf');
  });

  it('trims surrounding whitespace', () => {
    expect(buildOutputFileName('  story.pdf  ')).toBe('story-booklet.pdf');
  });

  it('falls back for empty or whitespace-only names', () => {
    expect(buildOutputFileName('')).toBe('converted-booklet.pdf');
    expect(buildOutputFileName('   ')).toBe('converted-booklet.pdf');
  });
});

describe('buildZipFileName', () => {
  const downloadedAt = new Date('2026-06-18T14:32:05');

  it('uses the source PDF name for a single result with a short timestamp', () => {
    expect(buildZipFileName(['绘本-booklet.pdf'], downloadedAt)).toBe('绘本-booklet-0618-143205.zip');
  });

  it('uses the first source PDF name and result count for multiple results', () => {
    expect(buildZipFileName(['绘本-booklet.pdf', '封面-booklet.pdf', '内页-booklet.pdf'], downloadedAt)).toBe(
      '绘本等3个-booklets-0618-143205.zip',
    );
  });

  it('keeps generated zip names short', () => {
    expect(
      buildZipFileName(['A very very long picture book title that should not take over downloads-booklet.pdf'], downloadedAt),
    ).toBe('A very very long pict-booklet-0618-143205.zip');
  });

  it('falls back when no result file names are available', () => {
    expect(buildZipFileName([], downloadedAt)).toBe('booklet-results-0618-143205.zip');
  });

  it('removes characters that are unsafe in downloaded file names', () => {
    expect(buildZipFileName(['story:/chapter*1?-booklet.pdf'], downloadedAt)).toBe(
      'story-chapter-1-booklet-0618-143205.zip',
    );
  });
});
