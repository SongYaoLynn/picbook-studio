import path from "node:path";
import type { FetchMagazineOptions, OutputPaths } from "./types";

export function planOutputPaths(options: FetchMagazineOptions): OutputPaths {
  const baseName = sanitizeName(
    options.name ??
      (options.out ? path.basename(options.out, path.extname(options.out)) : nameFromUrl(options.sourceUrl)),
  );
  const parentDir = options.out ? path.dirname(options.out) : "downloads";
  const rootDir = path.join(parentDir, baseName);

  return {
    rootDir,
    pagesDir: path.join(rootDir, "pages"),
    manifestPath: path.join(rootDir, "manifest.json"),
    pdfPath: path.join(rootDir, `${baseName}.pdf`),
    baseName,
  };
}

function nameFromUrl(sourceUrl: string): string {
  const url = new URL(sourceUrl);
  const parts = url.pathname.split("/").filter(Boolean);
  const qikanIndex = parts.indexOf("qikan");
  if (qikanIndex >= 0 && parts.length >= qikanIndex + 4) {
    return `magazine-${parts[qikanIndex + 1]}-${parts[qikanIndex + 2]}-${parts[qikanIndex + 3]}`;
  }
  return `magazine-${Date.now()}`;
}

function sanitizeName(value: string): string {
  const sanitized = value.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim();
  if (!sanitized) {
    throw new Error("Output name is empty after sanitizing");
  }
  return sanitized;
}
