import { describe, expect, it } from "vitest";
import { createInitialManifest, mergeManifest } from "./manifest";

const pages = [
  { pageNumber: 1, url: "https://cdn.example.com/page/1.jpg", extension: "jpg" as const },
  { pageNumber: 2, url: "https://cdn.example.com/page/2.jpg", extension: "jpg" as const },
];

describe("manifest", () => {
  it("creates pending pages with padded file names", () => {
    const manifest = createInitialManifest("https://example.com/reader", pages);

    expect(manifest.sourceUrl).toBe("https://example.com/reader");
    expect(manifest.pages.map((page) => page.fileName)).toEqual(["001.jpg", "002.jpg"]);
    expect(manifest.pages.map((page) => page.status)).toEqual(["pending", "pending"]);
  });

  it("preserves downloaded pages when merging for resume", () => {
    const existing = createInitialManifest("https://example.com/reader", pages);
    existing.pages[0] = {
      ...existing.pages[0],
      status: "downloaded",
      bytes: 123,
    };

    const merged = mergeManifest(existing, "https://example.com/reader", pages);

    expect(merged.pages[0].status).toBe("downloaded");
    expect(merged.pages[0].bytes).toBe(123);
    expect(merged.pages[1].status).toBe("pending");
  });
});
