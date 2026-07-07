import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import type { MagazineManifest, ManifestPage } from "./types";

export async function createPdfFromManifest(
  manifest: MagazineManifest,
  pagesDir: string,
  pdfPath: string,
): Promise<void> {
  const downloadedPages = manifest.pages
    .filter((page) => page.status === "downloaded")
    .sort((left, right) => left.pageNumber - right.pageNumber);

  if (downloadedPages.length === 0) {
    throw new Error("No downloaded pages available for PDF creation");
  }

  const pdf = await PDFDocument.create();
  for (const page of downloadedPages) {
    await addImagePage(pdf, pagesDir, page);
  }

  await fs.writeFile(pdfPath, await pdf.save());
}

async function addImagePage(pdf: PDFDocument, pagesDir: string, page: ManifestPage): Promise<void> {
  const imageBytes = new Uint8Array(await fs.readFile(path.join(pagesDir, page.fileName)));
  const image = page.extension === "png" ? await pdf.embedPng(imageBytes) : await pdf.embedJpg(imageBytes);
  const pdfPage = pdf.addPage([image.width, image.height]);
  pdfPage.drawImage(image, {
    x: 0,
    y: 0,
    width: image.width,
    height: image.height,
  });
}
