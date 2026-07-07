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
  const numericPage = parseNumericPagePath(parsed.pathname);
  if (numericPage) {
    return { ...numericPage, url };
  }

  const fliphtml5Page = parseFliphtml5TabletPath(parsed.pathname);
  return fliphtml5Page ? { ...fliphtml5Page, url } : undefined;
}

function parseNumericPagePath(pathname: string): Omit<PageImage, "url"> | undefined {
  const match = pathname.match(/(?:^|\/)(\d{1,4})\.(jpg|jpeg|png)$/i);
  if (!match) {
    return undefined;
  }

  const pageNumber = Number.parseInt(match[1] ?? "", 10);
  const extension = (match[2] ?? "").toLowerCase();
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || !supportedExtensions.has(extension)) {
    return undefined;
  }

  if (!/\/page\//i.test(pathname) && !/\/pages\//i.test(pathname)) {
    return undefined;
  }

  return { pageNumber, extension: extension as PageImage["extension"] };
}

function parseFliphtml5TabletPath(pathname: string): Omit<PageImage, "url"> | undefined {
  if (!/\/html5\/tablet\/normal\//i.test(pathname)) {
    return undefined;
  }

  const match = pathname.match(/_(\d{1,4})(?:_([lr]))?\.(jpg|jpeg|png)$/i);
  if (!match) {
    return undefined;
  }

  const spreadNumber = Number.parseInt(match[1] ?? "", 10);
  const side = match[2]?.toLowerCase();
  const extension = (match[3] ?? "").toLowerCase();
  if (!Number.isInteger(spreadNumber) || spreadNumber < 1 || !supportedExtensions.has(extension)) {
    return undefined;
  }

  const pageNumber = side ? (spreadNumber - 1) * 2 + (side === "l" ? 0 : 1) : spreadNumber;
  return { pageNumber, extension: extension as PageImage["extension"] };
}

function canonicalImageUrl(url: string): string {
  const parsed = new URL(url);
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString();
}
