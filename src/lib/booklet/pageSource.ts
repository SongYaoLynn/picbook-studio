import { PDFDocument, type PDFEmbeddedPage, type PDFPage } from 'pdf-lib';
import type { BookletPlan, BookletSettings } from '../../types/booklet';
import { createBookletPlan } from './pagination';

const WIDE_PAGE_RATIO = 1.35;

export type LogicalSourcePart = 'full' | 'left' | 'right';

export interface LogicalSourcePage {
  logicalPageNumber: number;
  sourcePageIndex: number;
  sourcePart: LogicalSourcePart;
  width: number;
  height: number;
  boundingBox: {
    left: number;
    bottom: number;
    right: number;
    top: number;
  };
}

export interface EmbeddedLogicalSourcePage {
  embeddedPage: PDFEmbeddedPage;
  logicalPage: LogicalSourcePage;
}

type LogicalSourcePageDraft = Omit<LogicalSourcePage, 'logicalPageNumber'>;

export async function getLogicalSourcePages(
  inputBytes: ArrayBuffer | Uint8Array,
  settings: BookletSettings,
): Promise<LogicalSourcePage[]> {
  const sourceBytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);
  const sourceDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });

  return getLogicalSourcePagesFromDocument(sourceDoc, settings);
}

export function getLogicalSourcePagesFromDocument(
  sourceDoc: PDFDocument,
  settings: Pick<BookletSettings, 'pageSourceMode'>,
): LogicalSourcePage[] {
  const pages = sourceDoc.getPages();
  const logicalPages =
    settings.pageSourceMode === 'split-wide-pages' && startsWithCoverSpreads(pages)
      ? getMixedSaddleStitchLogicalPages(pages)
      : getSequentialLogicalPages(pages, settings.pageSourceMode);

  return logicalPages.map((page, index) => ({
    ...page,
    logicalPageNumber: index + 1,
  }));
}

export function createBookletPlanForSourcePages(
  sourcePages: readonly LogicalSourcePage[],
  settings: BookletSettings,
): BookletPlan {
  return createBookletPlan(sourcePages.length, settings);
}

export async function embedLogicalSourcePages(
  outputDoc: PDFDocument,
  sourceDoc: PDFDocument,
  logicalPages: readonly LogicalSourcePage[],
  plan: BookletPlan,
): Promise<Map<number, EmbeddedLogicalSourcePage>> {
  const planPageNumbers = collectPlanSourcePageNumbers(plan);
  const pagesToEmbed = planPageNumbers.map((pageNumber) => {
    const logicalPage = logicalPages[pageNumber - 1];

    return sourceDoc.getPage(logicalPage.sourcePageIndex);
  });
  const boundingBoxes = planPageNumbers.map((pageNumber) => logicalPages[pageNumber - 1].boundingBox);

  pagesToEmbed.forEach(ensureEmbeddableBlankPage);
  const embeddedPages = await outputDoc.embedPages(pagesToEmbed, boundingBoxes);

  return new Map(
    planPageNumbers.map((pageNumber, index) => [
      pageNumber,
      {
        embeddedPage: embeddedPages[index],
        logicalPage: logicalPages[pageNumber - 1],
      },
    ]),
  );
}

function getLogicalPagesForPhysicalPage(
  page: PDFPage,
  sourcePageIndex: number,
  pageSourceMode: BookletSettings['pageSourceMode'],
): Omit<LogicalSourcePage, 'logicalPageNumber'>[] {
  const width = page.getWidth();
  const height = page.getHeight();

  if (pageSourceMode !== 'split-wide-pages' || !isWidePage(page)) {
    return [createLogicalPage(sourcePageIndex, 'full', 0, 0, width, height)];
  }

  return splitWidePage(page, sourcePageIndex);
}

function getSequentialLogicalPages(
  pages: PDFPage[],
  pageSourceMode: BookletSettings['pageSourceMode'],
): LogicalSourcePageDraft[] {
  return pages.flatMap((page, sourcePageIndex) => getLogicalPagesForPhysicalPage(page, sourcePageIndex, pageSourceMode));
}

function getMixedSaddleStitchLogicalPages(pages: PDFPage[]): LogicalSourcePageDraft[] {
  const [backCover, frontCover] = splitWidePage(pages[0], 0);
  const [insideFrontCover, insideBackCover] = splitWidePage(pages[1], 1);
  const bodyPages = pages.slice(2).flatMap((page, sourcePageIndex) =>
    getLogicalPagesForPhysicalPage(page, sourcePageIndex + 2, 'split-wide-pages'),
  );

  return [frontCover, insideFrontCover, ...bodyPages, insideBackCover, backCover];
}

function startsWithCoverSpreads(pages: PDFPage[]): boolean {
  return pages.length >= 2 && isWidePage(pages[0]) && isWidePage(pages[1]);
}

function isWidePage(page: PDFPage): boolean {
  return page.getWidth() > page.getHeight() * WIDE_PAGE_RATIO;
}

function splitWidePage(page: PDFPage, sourcePageIndex: number): LogicalSourcePageDraft[] {
  const width = page.getWidth();
  const height = page.getHeight();
  const mid = width / 2;

  return [
    createLogicalPage(sourcePageIndex, 'left', 0, 0, mid, height),
    createLogicalPage(sourcePageIndex, 'right', mid, 0, width, height),
  ];
}

function createLogicalPage(
  sourcePageIndex: number,
  sourcePart: LogicalSourcePart,
  left: number,
  bottom: number,
  right: number,
  top: number,
): LogicalSourcePageDraft {
  return {
    sourcePageIndex,
    sourcePart,
    width: right - left,
    height: top - bottom,
    boundingBox: { left, bottom, right, top },
  };
}

function collectPlanSourcePageNumbers(plan: BookletPlan): number[] {
  const pageNumbers = new Set<number>();

  for (const spread of plan.spreads) {
    for (const pageNumber of [spread.left.sourcePageNumber, spread.right.sourcePageNumber]) {
      if (pageNumber !== null) {
        pageNumbers.add(pageNumber);
      }
    }
  }

  return [...pageNumbers];
}

function ensureEmbeddableBlankPage(sourcePage: PDFPage): void {
  if (!sourcePage.node.Contents()) {
    sourcePage.pushOperators();
  }
}
