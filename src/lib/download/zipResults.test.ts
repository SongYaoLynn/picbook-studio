import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { createResultsZip } from './zipResults';

describe('createResultsZip', () => {
  it('creates a zip containing every successful result', async () => {
    const blob = await createResultsZip([
      { fileName: 'a-booklet.pdf', bytes: new Uint8Array([1, 2, 3]) },
      { fileName: 'b-booklet.pdf', bytes: new Uint8Array([4, 5, 6]) },
    ]);

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(['a-booklet.pdf', 'b-booklet.pdf']);
    await expect(zip.file('a-booklet.pdf')?.async('uint8array')).resolves.toEqual(new Uint8Array([1, 2, 3]));
  });

  it('rejects empty result lists', async () => {
    await expect(createResultsZip([])).rejects.toThrow('没有可打包的转换结果。');
  });
});
