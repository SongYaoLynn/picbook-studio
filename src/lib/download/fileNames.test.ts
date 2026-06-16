import { describe, expect, it } from 'vitest';
import { buildOutputFileName } from './fileNames';

describe('buildOutputFileName', () => {
  it('adds a booklet suffix before the extension', () => {
    expect(buildOutputFileName('绘本.pdf')).toBe('绘本-booklet.pdf');
  });

  it('handles names without an extension', () => {
    expect(buildOutputFileName('绘本')).toBe('绘本-booklet.pdf');
  });
});
