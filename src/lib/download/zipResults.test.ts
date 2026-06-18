import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { createResultsZip } from './zipResults';

describe('createResultsZip', () => {
  it('creates a zip containing every successful result', async () => {
    const blob = await createResultsZip([
      { fileName: 'a-booklet.pdf', blob: new Blob([new Uint8Array([1, 2, 3])]) },
      { fileName: 'b-booklet.pdf', blob: new Blob([new Uint8Array([4, 5, 6])]) },
    ]);

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(['a-booklet.pdf', 'b-booklet.pdf']);
    await expect(zip.file('a-booklet.pdf')?.async('uint8array')).resolves.toEqual(new Uint8Array([1, 2, 3]));
  });

  it('renames duplicate file names without losing any result bytes', async () => {
    const first = new Uint8Array([1, 1, 1]);
    const second = new Uint8Array([2, 2, 2]);
    const third = new Uint8Array([3, 3, 3]);
    const noExtensionFirst = new Uint8Array([4]);
    const noExtensionSecond = new Uint8Array([5]);
    const textFirst = new Uint8Array([6]);
    const textSecond = new Uint8Array([7]);

    const blob = await createResultsZip([
      { fileName: 'story-booklet.pdf', blob: new Blob([first]) },
      { fileName: 'story-booklet.pdf', blob: new Blob([second]) },
      { fileName: 'story-booklet.pdf', blob: new Blob([third]) },
      { fileName: 'cover', blob: new Blob([noExtensionFirst]) },
      { fileName: 'cover', blob: new Blob([noExtensionSecond]) },
      { fileName: 'notes.txt', blob: new Blob([textFirst]) },
      { fileName: 'notes.txt', blob: new Blob([textSecond]) },
    ]);

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());

    expect(Object.keys(zip.files).sort()).toEqual([
      'cover',
      'cover-2',
      'notes-2.txt',
      'notes.txt',
      'story-booklet-2.pdf',
      'story-booklet-3.pdf',
      'story-booklet.pdf',
    ]);
    await expect(zip.file('story-booklet.pdf')?.async('uint8array')).resolves.toEqual(first);
    await expect(zip.file('story-booklet-2.pdf')?.async('uint8array')).resolves.toEqual(second);
    await expect(zip.file('story-booklet-3.pdf')?.async('uint8array')).resolves.toEqual(third);
    await expect(zip.file('cover')?.async('uint8array')).resolves.toEqual(noExtensionFirst);
    await expect(zip.file('cover-2')?.async('uint8array')).resolves.toEqual(noExtensionSecond);
    await expect(zip.file('notes.txt')?.async('uint8array')).resolves.toEqual(textFirst);
    await expect(zip.file('notes-2.txt')?.async('uint8array')).resolves.toEqual(textSecond);
  });

  it('rejects empty result lists', async () => {
    await expect(createResultsZip([])).rejects.toThrow('没有可打包的转换结果。');
  });
});
