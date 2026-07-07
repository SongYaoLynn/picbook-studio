export function buildOutputFileName(inputName: string): string {
  const trimmed = inputName.trim() || 'converted';
  const baseName = trimmed.toLowerCase().endsWith('.pdf') ? trimmed.slice(0, -4) : trimmed;
  return `${baseName}-booklet.pdf`;
}

export function buildZipFileName(outputFileNames: string[], downloadedAt = new Date()): string {
  const firstBaseName = cleanFileNameBase(removeExtension(outputFileNames[0] ?? ''));
  const timestamp = formatDownloadTimestamp(downloadedAt);

  if (!firstBaseName) {
    return `booklet-results-${timestamp}.zip`;
  }

  if (outputFileNames.length === 1) {
    const sourceBaseName = removeBookletSuffix(firstBaseName);
    return `${truncateBaseName(sourceBaseName)}-booklet-${timestamp}.zip`;
  }

  const sourceBaseName = removeBookletSuffix(firstBaseName);
  return `${truncateBaseName(sourceBaseName)}等${outputFileNames.length}个-booklets-${timestamp}.zip`;
}

export function buildMergedPdfFileName(outputFileNames: string[], mergedAt = new Date()): string {
  const firstBaseName = cleanFileNameBase(removeExtension(outputFileNames[0] ?? ''));
  const timestamp = formatDownloadTimestamp(mergedAt);

  if (!firstBaseName) {
    return `booklet-results-merged-${timestamp}.pdf`;
  }

  const sourceBaseName = truncateBaseName(removeBookletSuffix(firstBaseName));

  if (outputFileNames.length === 1) {
    return `${sourceBaseName}-merged-${timestamp}.pdf`;
  }

  return `${sourceBaseName}等${outputFileNames.length}个-merged-${timestamp}.pdf`;
}

const ZIP_BASE_NAME_MAX_LENGTH = 21;

function removeExtension(fileName: string): string {
  const extensionStart = fileName.lastIndexOf('.');
  return extensionStart > 0 ? fileName.slice(0, extensionStart) : fileName;
}

function cleanFileNameBase(fileName: string): string {
  return fileName
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function removeBookletSuffix(fileName: string): string {
  return fileName.endsWith('-booklet') ? fileName.slice(0, -8) : fileName;
}

function truncateBaseName(fileName: string): string {
  return Array.from(fileName).slice(0, ZIP_BASE_NAME_MAX_LENGTH).join('');
}

function formatDownloadTimestamp(date: Date): string {
  const month = padDatePart(date.getMonth() + 1);
  const day = padDatePart(date.getDate());
  const hours = padDatePart(date.getHours());
  const minutes = padDatePart(date.getMinutes());
  const seconds = padDatePart(date.getSeconds());

  return `${month}${day}-${hours}${minutes}${seconds}`;
}

function padDatePart(value: number): string {
  return String(value).padStart(2, '0');
}
