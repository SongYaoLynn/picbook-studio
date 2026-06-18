import { readFile, writeFile } from 'node:fs/promises';
import { PDFDocument, degrees } from 'pdf-lib';

const INPUT = '/Users/songyao01/Downloads/打印/G1 有声PDF/001 Waking Up.pdf';
const OUTPUT = 'output/pdf/001 Waking Up - saddle stitch booklet.pdf';
const A4_LANDSCAPE = { width: 841.8897637795, height: 595.2755905512 };
const WIDE_PAGE_RATIO = 1.35;

function getLogicalPages(sourceDoc) {
  const logicalPages = [];

  sourceDoc.getPages().forEach((page, sourcePageIndex) => {
    const width = page.getWidth();
    const height = page.getHeight();

    if (width <= height * WIDE_PAGE_RATIO) {
      logicalPages.push({
        sourcePageIndex,
        width,
        height,
        boundingBox: { left: 0, bottom: 0, right: width, top: height },
      });
      return;
    }

    const mid = width / 2;
    logicalPages.push({
      sourcePageIndex,
      width: mid,
      height,
      boundingBox: { left: 0, bottom: 0, right: mid, top: height },
    });
    logicalPages.push({
      sourcePageIndex,
      width: mid,
      height,
      boundingBox: { left: mid, bottom: 0, right: width, top: height },
    });
  });

  return logicalPages;
}

function createPlan(pageCount) {
  const paddedPageCount = pageCount + ((4 - (pageCount % 4)) % 4);
  const spreads = [];
  let low = 1;
  let high = paddedPageCount;
  let outputPageNumber = 1;

  while (low < high) {
    spreads.push({ outputPageNumber, left: high, right: low, rotate: outputPageNumber % 2 === 0 });
    outputPageNumber += 1;
    low += 1;
    high -= 1;
    spreads.push({ outputPageNumber, left: low, right: high, rotate: outputPageNumber % 2 === 0 });
    outputPageNumber += 1;
    low += 1;
    high -= 1;
  }

  return spreads.map((spread) => ({
    ...spread,
    left: spread.left <= pageCount ? spread.left : null,
    right: spread.right <= pageCount ? spread.right : null,
  }));
}

function placement(logicalPage, side) {
  const slotWidth = A4_LANDSCAPE.width / 2;
  const slot = {
    x: side === 'left' ? 0 : slotWidth,
    y: 0,
    width: slotWidth,
    height: A4_LANDSCAPE.height,
  };
  const scale = Math.min(slot.width / logicalPage.width, slot.height / logicalPage.height);
  const width = logicalPage.width * scale;
  const height = logicalPage.height * scale;

  return {
    x: slot.x + (slot.width - width) / 2,
    y: slot.y + (slot.height - height) / 2,
    width,
    height,
  };
}

function sourcePageNumbers(spreads) {
  return [...new Set(spreads.flatMap((spread) => [spread.left, spread.right]).filter(Boolean))];
}

const inputBytes = await readFile(INPUT);
const sourceDoc = await PDFDocument.load(inputBytes);
const logicalPages = getLogicalPages(sourceDoc);
const spreads = createPlan(logicalPages.length);
const outputDoc = await PDFDocument.create();
const pageNumbers = sourcePageNumbers(spreads);
const physicalPages = pageNumbers.map((pageNumber) => sourceDoc.getPage(logicalPages[pageNumber - 1].sourcePageIndex));
const boundingBoxes = pageNumbers.map((pageNumber) => logicalPages[pageNumber - 1].boundingBox);
const embeddedPages = await outputDoc.embedPages(physicalPages, boundingBoxes);
const embeddedByPageNumber = new Map(pageNumbers.map((pageNumber, index) => [pageNumber, embeddedPages[index]]));

for (const spread of spreads) {
  const outputPage = outputDoc.addPage([A4_LANDSCAPE.width, A4_LANDSCAPE.height]);

  for (const [sourcePageNumber, side] of [
    [spread.left, 'left'],
    [spread.right, 'right'],
  ]) {
    if (!sourcePageNumber) continue;

    const logicalPage = logicalPages[sourcePageNumber - 1];
    outputPage.drawPage(embeddedByPageNumber.get(sourcePageNumber), placement(logicalPage, side));
  }

  if (spread.rotate) {
    outputPage.setRotation(degrees(180));
  }
}

await writeFile(OUTPUT, await outputDoc.save());
console.log(`PDF physical pages: ${sourceDoc.getPageCount()}`);
console.log(`Logical book pages: ${logicalPages.length}`);
console.log(`Output pages: ${spreads.length}`);
console.log(`Wrote ${OUTPUT}`);
