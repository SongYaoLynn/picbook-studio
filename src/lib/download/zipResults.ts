import JSZip from 'jszip';

export interface ZipResultInput {
  fileName: string;
  bytes: Uint8Array;
}

function appendDuplicateSuffix(fileName: string, suffix: number): string {
  const extensionStart = fileName.lastIndexOf('.');

  if (extensionStart > 0) {
    return `${fileName.slice(0, extensionStart)}-${suffix}${fileName.slice(extensionStart)}`;
  }

  return `${fileName}-${suffix}`;
}

function getUniqueZipFileName(fileName: string, usedFileNames: Set<string>): string {
  if (!usedFileNames.has(fileName)) {
    usedFileNames.add(fileName);
    return fileName;
  }

  let suffix = 2;
  let uniqueFileName = appendDuplicateSuffix(fileName, suffix);

  while (usedFileNames.has(uniqueFileName)) {
    suffix += 1;
    uniqueFileName = appendDuplicateSuffix(fileName, suffix);
  }

  usedFileNames.add(uniqueFileName);
  return uniqueFileName;
}

export async function createResultsZip(results: ZipResultInput[]): Promise<Blob> {
  if (results.length === 0) {
    throw new Error('没有可打包的转换结果。');
  }

  const zip = new JSZip();
  const usedFileNames = new Set<string>();

  for (const result of results) {
    zip.file(getUniqueZipFileName(result.fileName, usedFileNames), result.bytes);
  }

  return zip.generateAsync({ type: 'blob' });
}
