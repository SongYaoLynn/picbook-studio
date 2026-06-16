import JSZip from 'jszip';

export interface ZipResultInput {
  fileName: string;
  bytes: Uint8Array;
}

export async function createResultsZip(results: ZipResultInput[]): Promise<Blob> {
  if (results.length === 0) {
    throw new Error('没有可打包的转换结果。');
  }

  const zip = new JSZip();

  for (const result of results) {
    zip.file(result.fileName, result.bytes);
  }

  return zip.generateAsync({ type: 'blob' });
}
