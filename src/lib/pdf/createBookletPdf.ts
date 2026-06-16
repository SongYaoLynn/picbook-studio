import {
  PDFDocument,
  type PDFPage,
  clip,
  degrees,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
} from 'pdf-lib';
import type { BookletSettings, PageSlot } from '../../types/booklet';
import { A4_LANDSCAPE, computePagePlacement } from '../booklet/layout';
import { createBookletPlan } from '../booklet/pagination';
import { toUserVisiblePdfError } from './pdfErrors';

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

    for (const spread of plan.spreads) {
      const outputPage = outputDoc.addPage([A4_LANDSCAPE.width, A4_LANDSCAPE.height]);

      await drawSlot(outputDoc, sourceDoc, outputPage, spread.left, settings);
      await drawSlot(outputDoc, sourceDoc, outputPage, spread.right, settings);

      if (spread.rotate) {
        outputPage.setRotation(degrees(180));
      }
    }

    return outputDoc.save();
  } catch (error) {
    throw toUserVisiblePdfError(error);
  }
}

async function drawSlot(
  outputDoc: PDFDocument,
  sourceDoc: PDFDocument,
  outputPage: PDFPage,
  slot: PageSlot,
  settings: BookletSettings,
): Promise<void> {
  if (slot.sourcePageNumber === null) {
    return;
  }

  const sourcePage = sourceDoc.getPage(slot.sourcePageNumber - 1);
  const embeddedPage = await outputDoc.embedPage(sourcePage);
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
