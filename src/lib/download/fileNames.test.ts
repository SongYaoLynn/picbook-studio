import { describe, expect, it } from 'vitest';
import { buildOutputFileName } from './fileNames';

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
