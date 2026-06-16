export function buildOutputFileName(inputName: string): string {
  const trimmed = inputName.trim() || 'converted';
  const baseName = trimmed.toLowerCase().endsWith('.pdf') ? trimmed.slice(0, -4) : trimmed;
  return `${baseName}-booklet.pdf`;
}
