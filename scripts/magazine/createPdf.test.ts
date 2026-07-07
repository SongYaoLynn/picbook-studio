import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { createPdfFromManifest } from "./createPdf";
import type { MagazineManifest } from "./types";

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lO7Q9QAAAABJRU5ErkJggg==",
  "base64",
);

describe("createPdfFromManifest", () => {
  it("creates one PDF page per downloaded image", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "magazine-pdf-"));
    const pagesDir = path.join(root, "pages");
    const pdfPath = path.join(root, "output.pdf");
    await fs.mkdir(pagesDir);
    await fs.writeFile(path.join(pagesDir, "001.png"), onePixelPng);
    await fs.writeFile(path.join(pagesDir, "002.png"), onePixelPng);

    const manifest: MagazineManifest = {
      sourceUrl: "https://example.com/reader",
      createdAt: "2026-07-01T00:00:00.000Z",
      updatedAt: "2026-07-01T00:00:00.000Z",
      pages: [
        { pageNumber: 1, url: "https://example.com/1.png", extension: "png", fileName: "001.png", status: "downloaded" },
        { pageNumber: 2, url: "https://example.com/2.png", extension: "png", fileName: "002.png", status: "downloaded" },
      ],
    };

    await createPdfFromManifest(manifest, pagesDir, pdfPath);

    const pdf = await PDFDocument.load(new Uint8Array(await fs.readFile(pdfPath)));
    expect(pdf.getPageCount()).toBe(2);
  });

  it("rejects manifests with no downloaded pages", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "magazine-pdf-empty-"));
    const manifest: MagazineManifest = {
      sourceUrl: "https://example.com/reader",
      createdAt: "2026-07-01T00:00:00.000Z",
      updatedAt: "2026-07-01T00:00:00.000Z",
      pages: [],
    };

    await expect(createPdfFromManifest(manifest, root, path.join(root, "output.pdf"))).rejects.toThrow(
      "No downloaded pages available for PDF creation",
    );
  });
});
