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
