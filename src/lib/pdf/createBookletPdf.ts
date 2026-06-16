import {
  PDFDocument,
  type PDFEmbeddedPage,
  type PDFPage,
  clip,
  degrees,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
} from 'pdf-lib';
import type { BookletPlan, BookletSettings, PageSlot } from '../../types/booklet';
import { A4_LANDSCAPE, computePagePlacement } from '../booklet/layout';
import { createBookletPlan } from '../booklet/pagination';
import { toUserVisiblePdfError } from './pdfErrors';

const CONVERSION_ERROR_MESSAGE = '处理失败，可能是文件过大或浏览器内存不足。请尝试单独处理该文件。';

interface EmbeddedSourcePage {
  embeddedPage: PDFEmbeddedPage;
  sourcePage: PDFPage;
}

export async function createBookletPdf(
  inputBytes: ArrayBuffer | Uint8Array,
  settings: BookletSettings,
): Promise<Uint8Array> {
  try {
    const sourceBytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);
    const sourceDoc = await PDFDocument.load(sourceBytes);
    const sourcePageCount = sourceDoc.getPageCount();
    const plan = createBookletPlan(sourcePageCount, settings);
    const outputDoc = await PDFDocument.create();
    const embeddedSourcePages = await embedPlanSourcePages(outputDoc, sourceDoc, plan);

    for (const spread of plan.spreads) {
      const outputPage = outputDoc.addPage([A4_LANDSCAPE.width, A4_LANDSCAPE.height]);

      drawSlot(embeddedSourcePages, outputPage, spread.left, settings);
      drawSlot(embeddedSourcePages, outputPage, spread.right, settings);

      if (spread.rotate) {
        outputPage.setRotation(degrees(180));
      }
    }

    return await outputDoc.save();
  } catch (error) {
    throw toUserVisiblePdfError(error, CONVERSION_ERROR_MESSAGE);
  }
}

async function embedPlanSourcePages(
  outputDoc: PDFDocument,
  sourceDoc: PDFDocument,
  plan: BookletPlan,
): Promise<Map<number, EmbeddedSourcePage>> {
  const sourcePageNumbers = collectPlanSourcePageNumbers(plan);
  const sourcePages = sourcePageNumbers.map((pageNumber) => sourceDoc.getPage(pageNumber - 1));
  sourcePages.forEach(ensureEmbeddableBlankPage);
  const embeddedPages = await outputDoc.embedPages(sourcePages);

  return new Map(
    sourcePageNumbers.map((pageNumber, index) => [
      pageNumber,
      {
        embeddedPage: embeddedPages[index],
        sourcePage: sourcePages[index],
      },
    ]),
  );
}

function collectPlanSourcePageNumbers(plan: BookletPlan): number[] {
  const pageNumbers = new Set<number>();

  for (const spread of plan.spreads) {
    if (spread.left.sourcePageNumber !== null) {
      pageNumbers.add(spread.left.sourcePageNumber);
    }

    if (spread.right.sourcePageNumber !== null) {
      pageNumbers.add(spread.right.sourcePageNumber);
    }
  }

  return [...pageNumbers];
}

function ensureEmbeddableBlankPage(sourcePage: PDFPage): void {
  if (!sourcePage.node.Contents()) {
    sourcePage.pushOperators();
  }
}

function drawSlot(
  embeddedSourcePages: Map<number, EmbeddedSourcePage>,
  outputPage: PDFPage,
  slot: PageSlot,
  settings: BookletSettings,
): void {
  if (slot.sourcePageNumber === null) {
    return;
  }

  const embeddedSourcePage = embeddedSourcePages.get(slot.sourcePageNumber);

  if (!embeddedSourcePage) {
    throw new Error(`Missing embedded source page ${slot.sourcePageNumber}`);
  }

  const { embeddedPage, sourcePage } = embeddedSourcePage;
  const placement = computePagePlacement({
    sourceWidth: sourcePage.getWidth(),
    sourceHeight: sourcePage.getHeight(),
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
