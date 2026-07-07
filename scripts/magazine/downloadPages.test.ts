import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { downloadPages } from "./downloadPages";
import type { MagazineManifest } from "./types";

function createResponse(body: Buffer, ok = true, status = 200) {
  return {
    ok: () => ok,
    status: () => status,
    body: async () => body,
  };
}

describe("downloadPages", () => {
  it("downloads pending pages and updates manifest", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "magazine-download-"));
    const pagesDir = path.join(root, "pages");
    const request = {
      get: async () => createResponse(Buffer.from("image-bytes")),
    };
    const manifest: MagazineManifest = {
      sourceUrl: "https://example.com/reader",
      createdAt: "2026-07-01T00:00:00.000Z",
      updatedAt: "2026-07-01T00:00:00.000Z",
      pages: [
        { pageNumber: 1, url: "https://example.com/1.jpg", extension: "jpg", fileName: "001.jpg", status: "pending" },
      ],
    };

    const updated = await downloadPages(request, manifest, pagesDir);

    expect(await fs.readFile(path.join(pagesDir, "001.jpg"), "utf8")).toBe("image-bytes");
    expect(updated.pages[0]?.status).toBe("downloaded");
    expect(updated.pages[0]?.bytes).toBe(11);
  });

  it("skips pages already marked downloaded", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "magazine-download-skip-"));
    const request = {
      get: async () => {
        throw new Error("should not request downloaded page");
      },
    };
    const manifest: MagazineManifest = {
      sourceUrl: "https://example.com/reader",
      createdAt: "2026-07-01T00:00:00.000Z",
      updatedAt: "2026-07-01T00:00:00.000Z",
      pages: [
        { pageNumber: 1, url: "https://example.com/1.jpg", extension: "jpg", fileName: "001.jpg", status: "downloaded", bytes: 11 },
      ],
    };

    const updated = await downloadPages(request, manifest, root);

    expect(updated.pages[0]?.status).toBe("downloaded");
  });
});
