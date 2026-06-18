import {
  PDFDocument,
  type PDFEmbeddedPage,
  type PDFImage,
  type PDFPage,
  clip,
  degrees,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
} from 'pdf-lib';
import type { BookletPlan, BookletSettings, BookletSpread, PageSlot } from '../../types/booklet';
import { A4_LANDSCAPE, computePagePlacement } from '../booklet/layout';
import {
  createBookletPlanForSourcePages,
  embedLogicalSourcePages,
  getLogicalSourcePagesFromDocument,
  type EmbeddedLogicalSourcePage,
} from '../booklet/pageSource';
import { isEncryptedPdfError, loadPdfDocumentAllowingPermissionEncryption } from './loadPdfDocument';
import { toUserVisiblePdfError } from './pdfErrors';
import { rasterizePdfPages, type RasterizePdfPages, type RasterizedPdfPage } from './rasterizePdfPages';

const CONVERSION_ERROR_MESSAGE = '处理失败，可能是文件过大或浏览器内存不足。请尝试单独处理该文件。';

interface EmbeddedSourcePage {
  embeddedPage: PDFEmbeddedPage;
  width: number;
  height: number;
}

interface RasterizedSourcePage {
  rasterizedPage: RasterizedPdfPage;
  image: PDFImage;
}

interface CreateBookletPdfOptions {
  rasterizePdfPages?: RasterizePdfPages;
}

export async function createBookletPdf(
  inputBytes: ArrayBuffer | Uint8Array,
  settings: BookletSettings,
  options: CreateBookletPdfOptions = {},
): Promise<Uint8Array> {
  try {
    const sourceBytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);
    const sourceDoc = await loadPdfDocumentAllowingPermissionEncryption(sourceBytes);
    const logicalSourcePages = getLogicalSourcePagesFromDocument(sourceDoc, settings);
    const plan = createBookletPlanForSourcePages(logicalSourcePages, settings);
    const outputDoc = await PDFDocument.create();
    const renderSpreads = await createSpreadRenderer({
      outputDoc,
      sourceDoc,
      sourceBytes,
      logicalSourcePages,
      plan,
      rasterizePdfPages: options.rasterizePdfPages ?? rasterizePdfPages,
    });

    for (const spread of plan.spreads) {
      await renderSpreads(spread, settings);
    }

    return await outputDoc.save();
  } catch (error) {
    throw toUserVisiblePdfError(error, CONVERSION_ERROR_MESSAGE);
  }
}

type SpreadRenderer = (spread: BookletSpread, settings: BookletSettings) => Promise<void>;

async function createSpreadRenderer({
  outputDoc,
  sourceDoc,
  sourceBytes,
  logicalSourcePages,
  plan,
  rasterizePdfPages,
}: {
  outputDoc: PDFDocument;
  sourceDoc: PDFDocument;
  sourceBytes: Uint8Array;
  logicalSourcePages: ReturnType<typeof getLogicalSourcePagesFromDocument>;
  plan: BookletPlan;
  rasterizePdfPages: RasterizePdfPages;
}): Promise<SpreadRenderer> {
  if (sourceDoc.isEncrypted) {
    return createRasterizedSpreadRenderer(outputDoc, sourceBytes, rasterizePdfPages);
  }

  try {
    const sourcePages = await embedPlanSourcePages(outputDoc, sourceDoc, logicalSourcePages, plan);
    return async (spread, settings) => {
      drawSpread(outputDoc, sourcePages, spread, settings);
    };
  } catch (error) {
    if (!isEncryptedPdfError(error)) {
      throw error;
    }

    return createRasterizedSpreadRenderer(outputDoc, sourceBytes, rasterizePdfPages);
  }
}

async function embedPlanSourcePages(
  outputDoc: PDFDocument,
  sourceDoc: PDFDocument,
  logicalSourcePages: ReturnType<typeof getLogicalSourcePagesFromDocument>,
  plan: BookletPlan,
): Promise<Map<number, EmbeddedSourcePage>> {
  const embeddedLogicalPages = await embedLogicalSourcePages(outputDoc, sourceDoc, logicalSourcePages, plan);

  return new Map(
    [...embeddedLogicalPages.entries()].map(([pageNumber, sourcePage]) => [
      pageNumber,
      createEmbeddedSourcePage(sourcePage),
    ]),
  );
}

function createEmbeddedSourcePage(sourcePage: EmbeddedLogicalSourcePage): EmbeddedSourcePage {
  return {
    embeddedPage: sourcePage.embeddedPage,
    width: sourcePage.logicalPage.width,
    height: sourcePage.logicalPage.height,
  };
}

function collectPlanSourcePageNumbers(plan: BookletPlan): number[] {
  const pageNumbers = new Set<number>();

  for (const spread of plan.spreads) {
    collectSpreadSourcePageNumbers(spread).forEach((pageNumber) => pageNumbers.add(pageNumber));
  }

  return [...pageNumbers];
}

function collectSpreadSourcePageNumbers(spread: BookletSpread): number[] {
  return [spread.left.sourcePageNumber, spread.right.sourcePageNumber].filter(
    (pageNumber): pageNumber is number => pageNumber !== null,
  );
}

function createRasterizedSpreadRenderer(
  outputDoc: PDFDocument,
  sourceBytes: Uint8Array,
  rasterizePdfPages: RasterizePdfPages,
): SpreadRenderer {
  return async (spread, settings) => {
    const sourcePageNumbers = collectSpreadSourcePageNumbers(spread);
    const rasterizedPages = await rasterizePdfPages(sourceBytes, sourcePageNumbers);
    const sourcePages = new Map<number, RasterizedSourcePage>();

    for (const pageNumber of sourcePageNumbers) {
      const rasterizedPage = rasterizedPages.get(pageNumber);

      if (!rasterizedPage) {
        throw new Error(`Missing rasterized source page ${pageNumber}`);
      }

      const image = await outputDoc.embedPng(rasterizedPage.imageBytes);
      sourcePages.set(pageNumber, { rasterizedPage, image });
    }

    drawSpread(outputDoc, sourcePages, spread, settings);
  };
}

function drawSlot(
  sourcePages: Map<number, EmbeddedSourcePage | RasterizedSourcePage>,
  outputPage: PDFPage,
  slot: PageSlot,
  settings: BookletSettings,
): void {
  if (slot.sourcePageNumber === null) {
    return;
  }

  const sourcePage = sourcePages.get(slot.sourcePageNumber);

  if (!sourcePage) {
    throw new Error(`Missing embedded source page ${slot.sourcePageNumber}`);
  }

  if ('rasterizedPage' in sourcePage) {
    drawRasterizedPage(sourcePage, outputPage, slot, settings);
    return;
  }

  drawEmbeddedPage(sourcePage, outputPage, slot, settings);
}

function drawSpread(
  outputDoc: PDFDocument,
  sourcePages: Map<number, EmbeddedSourcePage | RasterizedSourcePage>,
  spread: BookletSpread,
  settings: BookletSettings,
): void {
  const outputPage = outputDoc.addPage([A4_LANDSCAPE.width, A4_LANDSCAPE.height]);

  drawSlot(sourcePages, outputPage, spread.left, settings);
  drawSlot(sourcePages, outputPage, spread.right, settings);

  if (spread.rotate) {
    outputPage.setRotation(degrees(180));
  }
}

function drawEmbeddedPage(
  embeddedSourcePage: EmbeddedSourcePage,
  outputPage: PDFPage,
  slot: PageSlot,
  settings: BookletSettings,
): void {
  const { embeddedPage } = embeddedSourcePage;
  const placement = computePagePlacement({
    sourceWidth: embeddedSourcePage.width,
    sourceHeight: embeddedSourcePage.height,
    side: slot.side,
    scalingMode: settings.scalingMode,
  });

  if (settings.scalingMode === 'fill') {
    outputPage.pushOperators(
      pushGraphicsState(),
      rectangle(
        placement.clipRect.x,
        placement.clipRect.y,
        placement.clipRect.width,
        placement.clipRect.height,
      ),
      clip(),
      endPath(),
    );
  }

  outputPage.drawPage(embeddedPage, {
    x: placement.drawRect.x,
    y: placement.drawRect.y,
    width: placement.drawRect.width,
    height: placement.drawRect.height,
  });

  if (settings.scalingMode === 'fill') {
    outputPage.pushOperators(popGraphicsState());
  }
}

function drawRasterizedPage(
  rasterizedSourcePage: RasterizedSourcePage,
  outputPage: PDFPage,
  slot: PageSlot,
  settings: BookletSettings,
): void {
  const { image, rasterizedPage } = rasterizedSourcePage;
  const placement = computePagePlacement({
    sourceWidth: rasterizedPage.width,
    sourceHeight: rasterizedPage.height,
    side: slot.side,
    scalingMode: settings.scalingMode,
  });

  if (settings.scalingMode === 'fill') {
    outputPage.pushOperators(
      pushGraphicsState(),
      rectangle(
        placement.clipRect.x,
        placement.clipRect.y,
        placement.clipRect.width,
        placement.clipRect.height,
      ),
      clip(),
      endPath(),
    );
  }

  outputPage.drawImage(image, {
    x: placement.drawRect.x,
    y: placement.drawRect.y,
    width: placement.drawRect.width,
    height: placement.drawRect.height,
  });

  if (settings.scalingMode === 'fill') {
    outputPage.pushOperators(popGraphicsState());
  }
}
