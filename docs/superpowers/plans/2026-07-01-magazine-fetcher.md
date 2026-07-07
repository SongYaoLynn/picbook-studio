# Magazine Fetcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local CLI that downloads page images from a user-accessible online magazine reader URL and combines them into a single-page-per-image PDF.

**Architecture:** Add a Node/TypeScript command under `scripts/` with small modules for CLI parsing, output path planning, resource discovery, page URL resolution, image downloading, manifest persistence, and PDF creation. The first working version supports direct reader URLs and uses Playwright to access resources through a normal browser context, while keeping pure parsing and manifest behavior unit-testable without external network access.

**Tech Stack:** TypeScript, Node ESM, Playwright, pdf-lib, Vitest, existing Vite/React project tooling.

## Global Constraints

- Only process resources the user can normally preview in the local browser context.
- Do not bypass login, payment, password, anti-hotlinking, or other access controls.
- First version supports a single online reader URL, not bulk site/year crawling.
- First version generates an original one-page-per-image PDF; booklet printing remains a later pipeline step.
- Preserve downloaded page images and `manifest.json` for inspection and resume.
- External website access is a manual acceptance check, not a default CI test dependency.

---

## File Structure

- Modify: `package.json` — add CLI script and Playwright/dev runtime dependencies.
- Modify: `README.md` — document usage, legal boundary, output layout, and validation commands.
- Create: `scripts/fetchMagazine.ts` — CLI entrypoint and orchestration.
- Create: `scripts/magazine/cli.ts` — parse `url`, `--out`, `--name`, `--max-pages`, `--headful`, `--resume`.
- Create: `scripts/magazine/paths.ts` — derive output directory, pages directory, PDF path, manifest path.
- Create: `scripts/magazine/types.ts` — shared TypeScript interfaces.
- Create: `scripts/magazine/manifest.ts` — read/write/merge manifest records.
- Create: `scripts/magazine/pageUrls.ts` — infer ordered page URLs from observed image/config URLs.
- Create: `scripts/magazine/discover.ts` — Playwright page loading, request capture, and page image discovery.
- Create: `scripts/magazine/downloadPages.ts` — download ordered images with Playwright request context.
- Create: `scripts/magazine/createPdf.ts` — embed downloaded jpg/png pages into a PDF.
- Create: `scripts/magazine/*.test.ts` — unit tests for pure modules and PDF ordering.

---

### Task 1: CLI Arguments And Output Paths

**Files:**
- Create: `scripts/magazine/types.ts`
- Create: `scripts/magazine/cli.ts`
- Create: `scripts/magazine/paths.ts`
- Create: `scripts/magazine/cli.test.ts`
- Create: `scripts/magazine/paths.test.ts`

**Interfaces:**
- Produces: `parseFetchMagazineArgs(argv: string[]): FetchMagazineOptions`
- Produces: `planOutputPaths(options: FetchMagazineOptions): OutputPaths`

- [ ] **Step 1: Create shared types**

Create `scripts/magazine/types.ts`:

```ts
export interface FetchMagazineOptions {
  sourceUrl: string;
  out?: string;
  name?: string;
  maxPages: number;
  headful: boolean;
  resume: boolean;
}

export interface OutputPaths {
  rootDir: string;
  pagesDir: string;
  manifestPath: string;
  pdfPath: string;
  baseName: string;
}

export interface DiscoveredResource {
  url: string;
  contentType?: string;
  kind: "image" | "config" | "html" | "script" | "other";
}

export interface PageImage {
  pageNumber: number;
  url: string;
  extension: "jpg" | "jpeg" | "png";
}

export interface ManifestPage extends PageImage {
  fileName: string;
  status: "pending" | "downloaded" | "failed";
  bytes?: number;
  error?: string;
}

export interface MagazineManifest {
  sourceUrl: string;
  createdAt: string;
  updatedAt: string;
  pages: ManifestPage[];
}
```

- [ ] **Step 2: Write CLI parser tests**

Create `scripts/magazine/cli.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { parseFetchMagazineArgs } from "./cli";

describe("parseFetchMagazineArgs", () => {
  it("parses the required source URL with defaults", () => {
    const options = parseFetchMagazineArgs([
      "https://example.com/reader.html?page=0",
    ]);

    expect(options).toEqual({
      sourceUrl: "https://example.com/reader.html?page=0",
      maxPages: 300,
      headful: false,
      resume: false,
    });
  });

  it("parses optional flags", () => {
    const options = parseFetchMagazineArgs([
      "https://example.com/reader.html?page=0",
      "--out",
      "downloads/book.pdf",
      "--name",
      "book-name",
      "--max-pages",
      "42",
      "--headful",
      "--resume",
    ]);

    expect(options).toEqual({
      sourceUrl: "https://example.com/reader.html?page=0",
      out: "downloads/book.pdf",
      name: "book-name",
      maxPages: 42,
      headful: true,
      resume: true,
    });
  });

  it("rejects missing source URL", () => {
    expect(() => parseFetchMagazineArgs([])).toThrow("Usage:");
  });

  it("rejects invalid max page count", () => {
    expect(() =>
      parseFetchMagazineArgs(["https://example.com", "--max-pages", "0"]),
    ).toThrow("--max-pages must be a positive integer");
  });
});
```

- [ ] **Step 3: Implement CLI parser**

Create `scripts/magazine/cli.ts`:

```ts
import type { FetchMagazineOptions } from "./types";

const usage = `Usage: npm run fetch-magazine -- <reader-url> [--out file.pdf] [--name title] [--max-pages count] [--headful] [--resume]`;

export function parseFetchMagazineArgs(argv: string[]): FetchMagazineOptions {
  const sourceUrl = argv[0];
  if (!sourceUrl || sourceUrl.startsWith("--")) {
    throw new Error(usage);
  }

  const options: FetchMagazineOptions = {
    sourceUrl,
    maxPages: 300,
    headful: false,
    resume: false,
  };

  for (let index = 1; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--out") {
      options.out = readValue(argv, index, arg);
      index += 1;
    } else if (arg === "--name") {
      options.name = readValue(argv, index, arg);
      index += 1;
    } else if (arg === "--max-pages") {
      const value = Number.parseInt(readValue(argv, index, arg), 10);
      if (!Number.isInteger(value) || value < 1) {
        throw new Error("--max-pages must be a positive integer");
      }
      options.maxPages = value;
      index += 1;
    } else if (arg === "--headful") {
      options.headful = true;
    } else if (arg === "--resume") {
      options.resume = true;
    } else {
      throw new Error(`Unknown argument: ${arg}\n${usage}`);
    }
  }

  return options;
}

function readValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}
```

- [ ] **Step 4: Write output path tests**

Create `scripts/magazine/paths.test.ts`:

```ts
import path from "node:path";
import { describe, expect, it } from "vitest";
import { planOutputPaths } from "./paths";

describe("planOutputPaths", () => {
  it("uses the pdf output name as the artifact directory name", () => {
    const planned = planOutputPaths({
      sourceUrl: "https://example.com/reader.html",
      out: "downloads/婴儿画报-2019-10.pdf",
      maxPages: 300,
      headful: false,
      resume: false,
    });

    expect(planned.baseName).toBe("婴儿画报-2019-10");
    expect(planned.rootDir).toBe(path.join("downloads", "婴儿画报-2019-10"));
    expect(planned.pagesDir).toBe(path.join("downloads", "婴儿画报-2019-10", "pages"));
    expect(planned.manifestPath).toBe(path.join("downloads", "婴儿画报-2019-10", "manifest.json"));
    expect(planned.pdfPath).toBe(path.join("downloads", "婴儿画报-2019-10", "婴儿画报-2019-10.pdf"));
  });

  it("derives a safe name from the URL when no output is specified", () => {
    const planned = planOutputPaths({
      sourceUrl: "https://example.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/flipviewerxpress.html?pswd=1&page=0",
      maxPages: 300,
      headful: false,
      resume: false,
    });

    expect(planned.baseName).toBe("magazine-yehb-2019-10");
    expect(planned.pdfPath).toBe(path.join("downloads", "magazine-yehb-2019-10", "magazine-yehb-2019-10.pdf"));
  });
});
```

- [ ] **Step 5: Implement output path planning**

Create `scripts/magazine/paths.ts`:

```ts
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
```

- [ ] **Step 6: Run Task 1 tests**

Run: `npm run test -- scripts/magazine/cli.test.ts scripts/magazine/paths.test.ts`

Expected: PASS.

---

### Task 2: Manifest And Page URL Resolution

**Files:**
- Create: `scripts/magazine/manifest.ts`
- Create: `scripts/magazine/manifest.test.ts`
- Create: `scripts/magazine/pageUrls.ts`
- Create: `scripts/magazine/pageUrls.test.ts`

**Interfaces:**
- Consumes: `PageImage`, `ManifestPage`, `MagazineManifest`
- Produces: `createInitialManifest(sourceUrl: string, pages: PageImage[]): MagazineManifest`
- Produces: `mergeManifest(existing: MagazineManifest | undefined, sourceUrl: string, pages: PageImage[]): MagazineManifest`
- Produces: `resolvePageImages(resources: DiscoveredResource[], maxPages: number): PageImage[]`

- [ ] **Step 1: Write manifest tests**

Create `scripts/magazine/manifest.test.ts`:

```ts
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
```

- [ ] **Step 2: Implement manifest helpers**

Create `scripts/magazine/manifest.ts`:

```ts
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
```

- [ ] **Step 3: Write page URL resolution tests**

Create `scripts/magazine/pageUrls.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { resolvePageImages } from "./pageUrls";

describe("resolvePageImages", () => {
  it("orders observed page images by numeric file name", () => {
    const pages = resolvePageImages(
      [
        { kind: "image", url: "https://cdn.example.com/files/page/2.jpg" },
        { kind: "image", url: "https://cdn.example.com/files/page/1.jpg" },
      ],
      300,
    );

    expect(pages).toEqual([
      { pageNumber: 1, url: "https://cdn.example.com/files/page/1.jpg", extension: "jpg" },
      { pageNumber: 2, url: "https://cdn.example.com/files/page/2.jpg", extension: "jpg" },
    ]);
  });

  it("deduplicates equivalent image URLs without query string noise", () => {
    const pages = resolvePageImages(
      [
        { kind: "image", url: "https://cdn.example.com/files/page/1.jpg?ts=1" },
        { kind: "image", url: "https://cdn.example.com/files/page/1.jpg?ts=2" },
      ],
      300,
    );

    expect(pages).toHaveLength(1);
    expect(pages[0]?.url).toBe("https://cdn.example.com/files/page/1.jpg?ts=1");
  });

  it("ignores non-page icons and unsupported formats", () => {
    const pages = resolvePageImages(
      [
        { kind: "image", url: "https://cdn.example.com/assets/loading.gif" },
        { kind: "image", url: "https://cdn.example.com/assets/logo.png" },
        { kind: "script", url: "https://cdn.example.com/app.js" },
      ],
      300,
    );

    expect(pages).toEqual([]);
  });

  it("respects maxPages", () => {
    const pages = resolvePageImages(
      [
        { kind: "image", url: "https://cdn.example.com/files/page/1.jpg" },
        { kind: "image", url: "https://cdn.example.com/files/page/2.jpg" },
      ],
      1,
    );

    expect(pages).toHaveLength(1);
  });
});
```

- [ ] **Step 4: Implement page URL resolution**

Create `scripts/magazine/pageUrls.ts`:

```ts
import type { DiscoveredResource, PageImage } from "./types";

const supportedExtensions = new Set(["jpg", "jpeg", "png"]);

export function resolvePageImages(resources: DiscoveredResource[], maxPages: number): PageImage[] {
  const byCanonicalUrl = new Map<string, PageImage>();

  for (const resource of resources) {
    if (resource.kind !== "image") {
      continue;
    }

    const parsed = parsePageImage(resource.url);
    if (!parsed) {
      continue;
    }

    const canonical = canonicalImageUrl(resource.url);
    if (!byCanonicalUrl.has(canonical)) {
      byCanonicalUrl.set(canonical, parsed);
    }
  }

  return [...byCanonicalUrl.values()]
    .sort((left, right) => left.pageNumber - right.pageNumber)
    .slice(0, maxPages);
}

function parsePageImage(url: string): PageImage | undefined {
  const parsed = new URL(url);
  const match = parsed.pathname.match(/(?:^|\/)(\d{1,4})\.(jpg|jpeg|png)$/i);
  if (!match) {
    return undefined;
  }

  const pageNumber = Number.parseInt(match[1] ?? "", 10);
  const extension = (match[2] ?? "").toLowerCase();
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || !supportedExtensions.has(extension)) {
    return undefined;
  }

  if (!/\/page\//i.test(parsed.pathname) && !/\/pages\//i.test(parsed.pathname)) {
    return undefined;
  }

  return {
    pageNumber,
    url,
    extension: extension as PageImage["extension"],
  };
}

function canonicalImageUrl(url: string): string {
  const parsed = new URL(url);
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString();
}
```

- [ ] **Step 5: Run Task 2 tests**

Run: `npm run test -- scripts/magazine/manifest.test.ts scripts/magazine/pageUrls.test.ts`

Expected: PASS.

---

### Task 3: PDF Creation From Downloaded Images

**Files:**
- Create: `scripts/magazine/createPdf.ts`
- Create: `scripts/magazine/createPdf.test.ts`

**Interfaces:**
- Consumes: `MagazineManifest`, `pagesDir`, `pdfPath`
- Produces: `createPdfFromManifest(manifest: MagazineManifest, pagesDir: string, pdfPath: string): Promise<void>`

- [ ] **Step 1: Write PDF creation test**

Create `scripts/magazine/createPdf.test.ts`:

```ts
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

    const pdf = await PDFDocument.load(await fs.readFile(pdfPath));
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
```

- [ ] **Step 2: Implement PDF creation**

Create `scripts/magazine/createPdf.ts`:

```ts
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
  const imageBytes = await fs.readFile(path.join(pagesDir, page.fileName));
  const image = page.extension === "png" ? await pdf.embedPng(imageBytes) : await pdf.embedJpg(imageBytes);
  const pdfPage = pdf.addPage([image.width, image.height]);
  pdfPage.drawImage(image, {
    x: 0,
    y: 0,
    width: image.width,
    height: image.height,
  });
}
```

- [ ] **Step 3: Run Task 3 tests**

Run: `npm run test -- scripts/magazine/createPdf.test.ts`

Expected: PASS.

---

### Task 4: Playwright Discovery And Downloading

**Files:**
- Modify: `package.json`
- Create: `scripts/magazine/discover.ts`
- Create: `scripts/magazine/downloadPages.ts`
- Create: `scripts/magazine/downloadPages.test.ts`

**Interfaces:**
- Consumes: `FetchMagazineOptions`, `PageImage`, `MagazineManifest`
- Produces: `discoverMagazineResources(options: FetchMagazineOptions): Promise<DiscoveredResource[]>`
- Produces: `downloadPages(request: APIRequestContext, manifest: MagazineManifest, pagesDir: string): Promise<MagazineManifest>`

- [ ] **Step 1: Add dependencies and CLI runner**

Modify `package.json` scripts and dev dependencies:

```json
{
  "scripts": {
    "fetch-magazine": "tsx scripts/fetchMagazine.ts"
  },
  "devDependencies": {
    "@playwright/test": "^1.57.0",
    "tsx": "^4.21.0"
  }
}
```

Keep existing scripts and dependencies unchanged.

- [ ] **Step 2: Write download tests with mocked request context**

Create `scripts/magazine/downloadPages.test.ts`:

```ts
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
```

- [ ] **Step 3: Implement downloader**

Create `scripts/magazine/downloadPages.ts`:

```ts
import fs from "node:fs/promises";
import path from "node:path";
import type { APIRequestContext } from "@playwright/test";
import type { MagazineManifest } from "./types";

type RequestLike = Pick<APIRequestContext, "get">;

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
      const response = await request.get(page.url, {
        headers: {
          referer: manifest.sourceUrl,
        },
      });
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
```

- [ ] **Step 4: Implement Playwright discovery**

Create `scripts/magazine/discover.ts`:

```ts
import { chromium } from "@playwright/test";
import type { DiscoveredResource, FetchMagazineOptions } from "./types";

export interface DiscoveryResult {
  resources: DiscoveredResource[];
  requestContext: Awaited<ReturnType<typeof chromium.launch>> extends infer Browser
    ? Browser extends { newContext: (...args: never[]) => Promise<infer Context> }
      ? Context extends { request: infer Request }
        ? Request
        : never
      : never
    : never;
  close: () => Promise<void>;
}

export async function discoverMagazineResources(options: FetchMagazineOptions): Promise<DiscoveryResult> {
  const browser = await chromium.launch({ headless: !options.headful });
  const context = await browser.newContext();
  const page = await context.newPage();
  const resources = new Map<string, DiscoveredResource>();

  page.on("response", async (response) => {
    const url = response.url();
    resources.set(url, {
      url,
      contentType: response.headers()["content-type"],
      kind: classifyResource(url, response.headers()["content-type"]),
    });
  });

  await page.goto(options.sourceUrl, { waitUntil: "networkidle", timeout: 60_000 });
  await page.waitForTimeout(1_000);

  return {
    resources: [...resources.values()],
    requestContext: context.request,
    close: async () => {
      await context.close();
      await browser.close();
    },
  };
}

function classifyResource(url: string, contentType = ""): DiscoveredResource["kind"] {
  const lowerUrl = url.toLowerCase();
  const lowerType = contentType.toLowerCase();

  if (lowerType.startsWith("image/") || /\.(jpg|jpeg|png)(?:[?#].*)?$/.test(lowerUrl)) {
    return "image";
  }
  if (/\.(json|js)(?:[?#].*)?$/.test(lowerUrl) && /(config|book|page)/i.test(lowerUrl)) {
    return "config";
  }
  if (lowerType.includes("html") || /\.html(?:[?#].*)?$/.test(lowerUrl)) {
    return "html";
  }
  if (/\.js(?:[?#].*)?$/.test(lowerUrl)) {
    return "script";
  }
  return "other";
}
```

- [ ] **Step 5: Run Task 4 tests**

Run: `npm run test -- scripts/magazine/downloadPages.test.ts`

Expected: PASS.

---

### Task 5: CLI Orchestration And Documentation

**Files:**
- Create: `scripts/fetchMagazine.ts`
- Modify: `README.md`

**Interfaces:**
- Consumes all previous module interfaces.
- Produces working command: `npm run fetch-magazine -- <reader-url> --out downloads/name.pdf`

- [ ] **Step 1: Implement CLI orchestration**

Create `scripts/fetchMagazine.ts`:

```ts
import fs from "node:fs/promises";
import { parseFetchMagazineArgs } from "./magazine/cli";
import { createPdfFromManifest } from "./magazine/createPdf";
import { discoverMagazineResources } from "./magazine/discover";
import { downloadPages } from "./magazine/downloadPages";
import { createInitialManifest, mergeManifest, readManifest, writeManifest } from "./magazine/manifest";
import { resolvePageImages } from "./magazine/pageUrls";
import { planOutputPaths } from "./magazine/paths";

async function main(): Promise<void> {
  const options = parseFetchMagazineArgs(process.argv.slice(2));
  const paths = planOutputPaths(options);
  await fs.mkdir(paths.rootDir, { recursive: true });

  console.log(`Opening reader: ${options.sourceUrl}`);
  const discovery = await discoverMagazineResources(options);

  try {
    const pageImages = resolvePageImages(discovery.resources, options.maxPages);
    if (pageImages.length === 0) {
      await fs.writeFile(
        `${paths.rootDir}/diagnostics.json`,
        `${JSON.stringify({ resources: discovery.resources }, null, 2)}\n`,
      );
      throw new Error(`No page images were discovered. Diagnostics saved to ${paths.rootDir}/diagnostics.json`);
    }

    const previous = options.resume ? await readManifest(paths.manifestPath) : undefined;
    const manifest = options.resume
      ? mergeManifest(previous, options.sourceUrl, pageImages)
      : createInitialManifest(options.sourceUrl, pageImages);

    await writeManifest(paths.manifestPath, manifest);
    const downloaded = await downloadPages(discovery.requestContext, manifest, paths.pagesDir);
    await writeManifest(paths.manifestPath, downloaded);
    await createPdfFromManifest(downloaded, paths.pagesDir, paths.pdfPath);

    const failedCount = downloaded.pages.filter((page) => page.status === "failed").length;
    console.log(`Downloaded pages: ${downloaded.pages.length - failedCount}/${downloaded.pages.length}`);
    console.log(`PDF written: ${paths.pdfPath}`);
    if (failedCount > 0) {
      console.warn(`Failed pages: ${failedCount}. Check ${paths.manifestPath}`);
    }
  } finally {
    await discovery.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
```

- [ ] **Step 2: Document usage**

Add to `README.md` after the existing development section:

```md
## 在线期刊归档实验工具

> 仅用于归档你已经能在浏览器中正常预览、且有权访问的期刊页面资源。不要用它绕过登录、付费、密码、防盗链或其他访问控制。

安装依赖后可运行：

```bash
npm run fetch-magazine -- "https://example.com/flipviewerxpress.html?page=0" --out downloads/期刊名称.pdf
```

常用参数：

- `--out downloads/name.pdf`：指定输出 PDF 名称；工具会在同级目录创建 `name/` 保存原图和 `manifest.json`。
- `--name name`：指定归档目录和 PDF 基础名称。
- `--max-pages 120`：限制最多解析的页数，默认 `300`。
- `--headful`：显示浏览器窗口，便于手动观察加载过程。
- `--resume`：复用已有 `manifest.json`，跳过已下载页面。

输出结构：

```text
downloads/name/
  manifest.json
  pages/001.jpg
  pages/002.jpg
  name.pdf
```
```

- [ ] **Step 3: Run focused tests**

Run: `npm run test -- scripts/magazine`

Expected: PASS.

- [ ] **Step 4: Run lint/build validation**

Run: `npm run lint`

Expected: PASS.

Run: `npm run build`

Expected: PASS.

- [ ] **Step 5: Manual acceptance command**

Run only when network access and Playwright browser binaries are available:

```bash
npm run fetch-magazine -- "https://shoutu.61read.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/flipviewerxpress.html?pswd=96836721&page=0" --out downloads/婴儿画报-2019-10.pdf --headful
```

Expected: `downloads/婴儿画报-2019-10/manifest.json`, downloaded page images, and `downloads/婴儿画报-2019-10/婴儿画报-2019-10.pdf` exist.

---

## Self-Review

- Spec coverage: The plan implements the CLI, direct reader URL input, Playwright resource discovery, page image ordering, manifest persistence, image downloading, and PDF generation. The plan explicitly excludes list-page selection, bulk crawling, and booklet output in this first version.
- Placeholder scan: No `TBD`, `TODO`, or unspecified error handling remains in implementation steps.
- Type consistency: `FetchMagazineOptions`, `OutputPaths`, `DiscoveredResource`, `PageImage`, `ManifestPage`, and `MagazineManifest` are defined in Task 1 and reused consistently in later tasks.
