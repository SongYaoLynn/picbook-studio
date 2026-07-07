import { chromium, type APIRequestContext, type Browser, type BrowserContext } from "@playwright/test";
import type { DiscoveredResource, FetchMagazineOptions } from "./types";

export interface DiscoveryResult {
  resources: DiscoveredResource[];
  requestContext: APIRequestContext;
  close: () => Promise<void>;
}

export async function discoverMagazineResources(options: FetchMagazineOptions): Promise<DiscoveryResult> {
  const browser = await chromium.launch({ headless: !options.headful });
  const context = await browser.newContext();
  const page = await context.newPage();
  const resources = new Map<string, DiscoveredResource>();

  page.on("response", (response) => {
    const url = response.url();
    const contentType = response.headers()["content-type"];
    resources.set(url, {
      url,
      contentType,
      kind: classifyResource(url, contentType),
    });
  });

  try {
    await page.goto(options.sourceUrl, { waitUntil: "networkidle", timeout: 60_000 });
  } catch (error) {
    await closeBrowser(context, browser);
    throw error;
  }
  await page.waitForTimeout(1_000);

  return {
    resources: [...resources.values()],
    requestContext: context.request,
    close: async () => closeBrowser(context, browser),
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

async function closeBrowser(context: BrowserContext, browser: Browser): Promise<void> {
  await context.close();
  await browser.close();
}
