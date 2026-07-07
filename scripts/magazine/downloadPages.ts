import fs from "node:fs/promises";
import path from "node:path";
import type { APIResponse } from "@playwright/test";
import type { MagazineManifest } from "./types";

type ResponseLike = Pick<APIResponse, "ok" | "status" | "body">;

interface RequestLike {
  get: (url: string, options?: { headers?: Record<string, string> }) => Promise<ResponseLike>;
}

export async function downloadPages(
  request: RequestLike,
  manifest: MagazineManifest,
  pagesDir: string,
): Promise<MagazineManifest> {
  await fs.mkdir(pagesDir, { recursive: true });
  const pages = [];

  for (const page of manifest.pages) {
    if (page.status === "downloaded") {
      pages.push(page);
      continue;
    }

    try {
      const response = (await request.get(page.url, {
        headers: {
          referer: manifest.sourceUrl,
        },
      })) as ResponseLike;
      if (!response.ok()) {
        throw new Error(`HTTP ${response.status()}`);
      }
      const body = await response.body();
      await fs.writeFile(path.join(pagesDir, page.fileName), body);
      pages.push({
        ...page,
        status: "downloaded" as const,
        bytes: body.length,
        error: undefined,
      });
    } catch (error) {
      pages.push({
        ...page,
        status: "failed" as const,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return {
    ...manifest,
    updatedAt: new Date().toISOString(),
    pages,
  };
}
