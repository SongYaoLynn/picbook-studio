import fs from "node:fs/promises";
import type { MagazineManifest, ManifestPage, PageImage } from "./types";

export function createInitialManifest(sourceUrl: string, pages: PageImage[]): MagazineManifest {
  const timestamp = new Date().toISOString();
  return {
    sourceUrl,
    createdAt: timestamp,
    updatedAt: timestamp,
    pages: pages.map(toPendingManifestPage),
  };
}

export function mergeManifest(
  existing: MagazineManifest | undefined,
  sourceUrl: string,
  pages: PageImage[],
): MagazineManifest {
  if (!existing) {
    return createInitialManifest(sourceUrl, pages);
  }

  const previousByUrl = new Map(existing.pages.map((page) => [page.url, page]));
  return {
    sourceUrl,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
    pages: pages.map((page) => {
      const previous = previousByUrl.get(page.url);
      return previous?.status === "downloaded" ? previous : toPendingManifestPage(page);
    }),
  };
}

export async function readManifest(path: string): Promise<MagazineManifest | undefined> {
  try {
    return JSON.parse(await fs.readFile(path, "utf8")) as MagazineManifest;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

export async function writeManifest(path: string, manifest: MagazineManifest): Promise<void> {
  const next = {
    ...manifest,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(path, `${JSON.stringify(next, null, 2)}\n`);
}

function toPendingManifestPage(page: PageImage): ManifestPage {
  return {
    ...page,
    fileName: `${String(page.pageNumber).padStart(3, "0")}.${page.extension === "jpeg" ? "jpg" : page.extension}`,
    status: "pending",
  };
}
