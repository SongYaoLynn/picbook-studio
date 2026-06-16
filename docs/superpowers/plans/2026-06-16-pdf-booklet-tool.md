# PDF Booklet Tool Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a browser-only React tool that converts one or more local PDFs into A4 landscape booklet PDFs with automatic padding, even-output-page 180-degree rotation, preview, individual downloads, and ZIP export.

**Architecture:** Start from an empty Vite React TypeScript app. Keep booklet math, PDF generation, preview rendering, ZIP creation, and task state in focused modules with unit tests; React components only orchestrate user input and display state. All PDF handling runs in the browser, with no upload path.

**Tech Stack:** Vite, React, TypeScript, Vitest, Testing Library, pdf-lib, pdfjs-dist, JSZip, lucide-react.

---

## References

- Product spec: `docs/superpowers/specs/2026-06-16-pdf-booklet-tool-design.md`
- Vite guide: https://vite.dev/guide/
- Vitest guide: https://vitest.dev/guide/
- pdf-lib API: https://pdf-lib.js.org/docs/api/classes/pdfdocument
- PDF.js examples: https://mozilla.github.io/pdf.js/examples/
- JSZip generateAsync docs: https://stuk.github.io/jszip/documentation/api_jszip/generate_async.html

## File Structure

- `package.json`: scripts and dependency metadata.
- `index.html`: Vite entry HTML.
- `tsconfig.json`, `tsconfig.node.json`, `vite.config.ts`: TypeScript and Vite configuration.
- `src/main.tsx`: React entry.
- `src/App.tsx`: top-level app orchestration.
- `src/App.css`: tool surface styling.
- `src/test/setup.ts`: Testing Library setup.
- `src/types/booklet.ts`: shared settings, plan, and task types.
- `src/lib/booklet/pagination.ts`: padding and booklet page-pair generation.
- `src/lib/booklet/layout.ts`: A4 constants and fit/fill placement math.
- `src/lib/pdf/readPdfInfo.ts`: PDF metadata loading.
- `src/lib/pdf/createBookletPdf.ts`: final PDF generation.
- `src/lib/pdf/pdfErrors.ts`: user-facing PDF error mapping.
- `src/lib/pdf/preview.ts`: preview page selection.
- `src/lib/pdf/renderThumbnails.ts`: browser thumbnail rendering with PDF.js.
- `src/lib/download/fileNames.ts`: output file naming.
- `src/lib/download/zipResults.ts`: ZIP creation.
- `src/lib/tasks/taskTypes.ts`: task model.
- `src/lib/tasks/taskReducer.ts`: task state transitions.
- `src/lib/tasks/fileIntake.ts`: file filtering and initial task creation.
- `src/components/FileDropZone.tsx`: file picker and drag/drop.
- `src/components/SettingsPanel.tsx`: padding, scaling, and rotation settings.
- `src/components/TaskList.tsx`: batch task display and actions.
- `src/components/PreviewPanel.tsx`: summary and thumbnails.
- `src/test/samplePdf.ts`: small PDF factory for tests.

## Task 1: Project Baseline

**Files:**
- Create: `package.json`
- Create: `index.html`
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `vite.config.ts`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/App.css`
- Create: `src/test/setup.ts`

- [ ] **Step 1: Initialize Git**

Run:

```bash
git init
```

Expected: command prints that an empty Git repository was initialized.

- [ ] **Step 2: Create the package manifest**

Create `package.json`:

```json
{
  "name": "picbook-studio",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "build": "tsc -b && vite build",
    "test": "vitest run --passWithNoTests",
    "test:watch": "vitest",
    "lint": "tsc -b --noEmit"
  },
  "dependencies": {},
  "devDependencies": {}
}
```

- [ ] **Step 3: Install dependencies**

Run:

```bash
npm install react react-dom pdf-lib pdfjs-dist jszip lucide-react
npm install -D typescript vite @vitejs/plugin-react vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @types/react @types/react-dom
```

Expected: `package-lock.json` is created and dependencies are written into `package.json`.

- [ ] **Step 4: Add TypeScript and Vite config**

Create `tsconfig.json`:

```json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.node.json" }
  ],
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "types": ["vitest/globals", "@testing-library/jest-dom"]
  },
  "include": ["src"]
}
```

Create `tsconfig.node.json`:

```json
{
  "compilerOptions": {
    "composite": true,
    "skipLibCheck": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "allowSyntheticDefaultImports": true,
    "strict": true
  },
  "include": ["vite.config.ts"]
}
```

Create `vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
});
```

- [ ] **Step 5: Add the initial app shell**

Create `index.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>绘本小册子转换器</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Create `src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
```

Create `src/main.tsx`:

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './App.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

Create `src/App.tsx`:

```tsx
export default function App() {
  return (
    <main className="app-shell">
      <section className="hero-panel" aria-labelledby="app-title">
        <div>
          <p className="eyebrow">本地处理 · 不上传 PDF</p>
          <h1 id="app-title">绘本小册子转换器</h1>
          <p className="intro">
            批量选择 PDF，转换成 A4 横向双面小册子排布，并自动旋转偶数输出页。
          </p>
        </div>
      </section>
    </main>
  );
}
```

Create `src/App.css`:

```css
:root {
  font-family:
    Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
    sans-serif;
  color: #18202f;
  background: #f6f7f9;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-width: 320px;
  min-height: 100vh;
}

button,
input,
select {
  font: inherit;
}

.app-shell {
  width: min(1180px, calc(100vw - 32px));
  margin: 0 auto;
  padding: 32px 0;
}

.hero-panel {
  display: flex;
  align-items: center;
  min-height: 180px;
  border-bottom: 1px solid #d7dce5;
}

.eyebrow {
  margin: 0 0 8px;
  color: #506070;
  font-size: 14px;
}

h1 {
  margin: 0;
  font-size: 42px;
  line-height: 1.05;
  letter-spacing: 0;
}

.intro {
  max-width: 720px;
  margin: 16px 0 0;
  color: #506070;
  line-height: 1.7;
}
```

- [ ] **Step 6: Verify baseline**

Run:

```bash
npm run lint
npm run test
npm run build
```

Expected:

- `npm run lint` exits successfully.
- `npm run test` exits successfully with no tests.
- `npm run build` creates `dist/`.

- [ ] **Step 7: Commit baseline**

Run:

```bash
git add .
git commit -m "chore: scaffold web app"
```

Expected: commit succeeds.

## Task 2: Booklet Pagination

**Files:**
- Create: `src/types/booklet.ts`
- Create: `src/lib/booklet/pagination.ts`
- Create: `src/lib/booklet/pagination.test.ts`

- [ ] **Step 1: Write failing pagination tests**

Create `src/lib/booklet/pagination.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createBookletPlan, getPaddingPageCount } from './pagination';

describe('getPaddingPageCount', () => {
  it('returns zero when the page count is already divisible by 4', () => {
    expect(getPaddingPageCount(8, 'auto')).toBe(0);
  });

  it('pads to the next multiple of 4', () => {
    expect(getPaddingPageCount(5, 'auto')).toBe(3);
    expect(getPaddingPageCount(6, 'auto')).toBe(2);
    expect(getPaddingPageCount(7, 'auto')).toBe(1);
  });

  it('rejects non-positive page counts', () => {
    expect(() => getPaddingPageCount(0, 'auto')).toThrow('这个 PDF 没有可处理的页面。');
  });

  it('rejects strict mode when the page count is not divisible by 4', () => {
    expect(() => getPaddingPageCount(5, 'strict')).toThrow('严格模式下，PDF 页数必须是 4 的倍数。');
  });
});

describe('createBookletPlan', () => {
  it('creates the expected 8-page booklet order', () => {
    const plan = createBookletPlan(8, defaultBookletSettings);

    expect(plan.paddingPageCount).toBe(0);
    expect(plan.paddedPageCount).toBe(8);
    expect(plan.outputPageCount).toBe(4);
    expect(plan.spreads.map((spread) => [spread.left.sourcePageNumber, spread.right.sourcePageNumber])).toEqual([
      [8, 1],
      [2, 7],
      [6, 3],
      [4, 5],
    ]);
    expect(plan.spreads.map((spread) => spread.rotate)).toEqual([false, true, false, true]);
  });

  it('creates the expected 12-page booklet order', () => {
    const plan = createBookletPlan(12, defaultBookletSettings);

    expect(plan.spreads.map((spread) => [spread.left.sourcePageNumber, spread.right.sourcePageNumber])).toEqual([
      [12, 1],
      [2, 11],
      [10, 3],
      [4, 9],
      [8, 5],
      [6, 7],
    ]);
  });

  it('represents appended blank pages as null source pages', () => {
    const plan = createBookletPlan(5, defaultBookletSettings);

    expect(plan.paddingPageCount).toBe(3);
    expect(plan.paddedPageCount).toBe(8);
    expect(plan.spreads.map((spread) => [spread.left.sourcePageNumber, spread.right.sourcePageNumber])).toEqual([
      [null, 1],
      [2, null],
      [null, 3],
      [4, 5],
    ]);
  });

  it('can disable even output page rotation', () => {
    const plan = createBookletPlan(8, {
      ...defaultBookletSettings,
      rotateEvenPages: false,
    });

    expect(plan.spreads.map((spread) => spread.rotate)).toEqual([false, false, false, false]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm run test -- src/lib/booklet/pagination.test.ts
```

Expected: FAIL because `../../types/booklet` and `./pagination` do not exist.

- [ ] **Step 3: Implement pagination types and logic**

Create `src/types/booklet.ts`:

```ts
export type PaddingMode = 'auto' | 'strict';
export type ScalingMode = 'fit' | 'fill';

export interface BookletSettings {
  paper: 'a4';
  orientation: 'landscape';
  paddingMode: PaddingMode;
  scalingMode: ScalingMode;
  rotateEvenPages: boolean;
}

export interface PageSlot {
  sourcePageNumber: number | null;
  side: 'left' | 'right';
}

export interface BookletSpread {
  outputPageNumber: number;
  left: PageSlot;
  right: PageSlot;
  rotate: boolean;
}

export interface BookletPlan {
  originalPageCount: number;
  paddingPageCount: number;
  paddedPageCount: number;
  outputPageCount: number;
  spreads: BookletSpread[];
}

export const defaultBookletSettings: BookletSettings = {
  paper: 'a4',
  orientation: 'landscape',
  paddingMode: 'auto',
  scalingMode: 'fit',
  rotateEvenPages: true,
};
```

Create `src/lib/booklet/pagination.ts`:

```ts
import type { BookletPlan, BookletSettings, PaddingMode } from '../../types/booklet';

export class BookletPlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BookletPlanError';
  }
}

export function getPaddingPageCount(pageCount: number, paddingMode: PaddingMode): number {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new BookletPlanError('这个 PDF 没有可处理的页面。');
  }

  const remainder = pageCount % 4;

  if (remainder === 0) {
    return 0;
  }

  if (paddingMode === 'strict') {
    throw new BookletPlanError('严格模式下，PDF 页数必须是 4 的倍数。');
  }

  return 4 - remainder;
}

export function createBookletPlan(originalPageCount: number, settings: BookletSettings): BookletPlan {
  const paddingPageCount = getPaddingPageCount(originalPageCount, settings.paddingMode);
  const paddedPageCount = originalPageCount + paddingPageCount;
  const spreads: BookletPlan['spreads'] = [];

  let low = 1;
  let high = paddedPageCount;
  let outputPageNumber = 1;

  while (low < high) {
    spreads.push(createSpread(outputPageNumber, high, low, originalPageCount, settings.rotateEvenPages));
    outputPageNumber += 1;
    low += 1;
    high -= 1;

    spreads.push(createSpread(outputPageNumber, low, high, originalPageCount, settings.rotateEvenPages));
    outputPageNumber += 1;
    low += 1;
    high -= 1;
  }

  return {
    originalPageCount,
    paddingPageCount,
    paddedPageCount,
    outputPageCount: spreads.length,
    spreads,
  };
}

function createSpread(
  outputPageNumber: number,
  leftPage: number,
  rightPage: number,
  originalPageCount: number,
  rotateEvenPages: boolean,
): BookletPlan['spreads'][number] {
  return {
    outputPageNumber,
    left: {
      side: 'left',
      sourcePageNumber: normalizeSourcePage(leftPage, originalPageCount),
    },
    right: {
      side: 'right',
      sourcePageNumber: normalizeSourcePage(rightPage, originalPageCount),
    },
    rotate: rotateEvenPages && outputPageNumber % 2 === 0,
  };
}

function normalizeSourcePage(pageNumber: number, originalPageCount: number): number | null {
  return pageNumber <= originalPageCount ? pageNumber : null;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run:

```bash
npm run test -- src/lib/booklet/pagination.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit pagination**

Run:

```bash
git add src/types/booklet.ts src/lib/booklet/pagination.ts src/lib/booklet/pagination.test.ts
git commit -m "feat: add booklet pagination"
```

Expected: commit succeeds.

## Task 3: Page Layout Geometry

**Files:**
- Create: `src/lib/booklet/layout.ts`
- Create: `src/lib/booklet/layout.test.ts`

- [ ] **Step 1: Write failing layout tests**

Create `src/lib/booklet/layout.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { A4_LANDSCAPE, computePagePlacement, getSlotRect } from './layout';

describe('A4_LANDSCAPE', () => {
  it('uses landscape A4 points', () => {
    expect(A4_LANDSCAPE.width).toBeCloseTo(841.89, 2);
    expect(A4_LANDSCAPE.height).toBeCloseTo(595.28, 2);
  });
});

describe('getSlotRect', () => {
  it('returns left and right half-page rectangles', () => {
    expect(getSlotRect('left')).toEqual({
      x: 0,
      y: 0,
      width: A4_LANDSCAPE.width / 2,
      height: A4_LANDSCAPE.height,
    });
    expect(getSlotRect('right')).toEqual({
      x: A4_LANDSCAPE.width / 2,
      y: 0,
      width: A4_LANDSCAPE.width / 2,
      height: A4_LANDSCAPE.height,
    });
  });
});

describe('computePagePlacement', () => {
  it('fits a portrait source page without cropping', () => {
    const placement = computePagePlacement({
      sourceWidth: 300,
      sourceHeight: 600,
      side: 'left',
      scalingMode: 'fit',
    });

    expect(placement.clipRect).toEqual(getSlotRect('left'));
    expect(placement.drawRect.height).toBeCloseTo(A4_LANDSCAPE.height, 3);
    expect(placement.drawRect.width).toBeCloseTo(297.6378, 3);
    expect(placement.drawRect.x).toBeGreaterThan(0);
    expect(placement.drawRect.y).toBeCloseTo(0, 3);
  });

  it('fills the half page and allows clipping', () => {
    const placement = computePagePlacement({
      sourceWidth: 300,
      sourceHeight: 600,
      side: 'right',
      scalingMode: 'fill',
    });

    expect(placement.clipRect).toEqual(getSlotRect('right'));
    expect(placement.drawRect.width).toBeCloseTo(A4_LANDSCAPE.width / 2, 3);
    expect(placement.drawRect.height).toBeGreaterThan(A4_LANDSCAPE.height);
    expect(placement.drawRect.x).toBeCloseTo(A4_LANDSCAPE.width / 2, 3);
    expect(placement.drawRect.y).toBeLessThan(0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm run test -- src/lib/booklet/layout.test.ts
```

Expected: FAIL because `./layout` does not exist.

- [ ] **Step 3: Implement layout geometry**

Create `src/lib/booklet/layout.ts`:

```ts
import type { PageSlot, ScalingMode } from '../../types/booklet';

export const A4_LANDSCAPE = {
  width: 841.8897637795,
  height: 595.2755905512,
} as const;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PagePlacementInput {
  sourceWidth: number;
  sourceHeight: number;
  side: PageSlot['side'];
  scalingMode: ScalingMode;
}

export interface PagePlacement {
  clipRect: Rect;
  drawRect: Rect;
}

export function getSlotRect(side: PageSlot['side']): Rect {
  const width = A4_LANDSCAPE.width / 2;

  return {
    x: side === 'left' ? 0 : width,
    y: 0,
    width,
    height: A4_LANDSCAPE.height,
  };
}

export function computePagePlacement(input: PagePlacementInput): PagePlacement {
  const slot = getSlotRect(input.side);
  const scale =
    input.scalingMode === 'fit'
      ? Math.min(slot.width / input.sourceWidth, slot.height / input.sourceHeight)
      : Math.max(slot.width / input.sourceWidth, slot.height / input.sourceHeight);

  const width = input.sourceWidth * scale;
  const height = input.sourceHeight * scale;

  return {
    clipRect: slot,
    drawRect: {
      x: slot.x + (slot.width - width) / 2,
      y: slot.y + (slot.height - height) / 2,
      width,
      height,
    },
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run:

```bash
npm run test -- src/lib/booklet/layout.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit layout geometry**

Run:

```bash
git add src/lib/booklet/layout.ts src/lib/booklet/layout.test.ts
git commit -m "feat: add booklet layout geometry"
```

Expected: commit succeeds.

## Task 4: PDF Reading And Booklet Generation

**Files:**
- Create: `src/lib/pdf/pdfErrors.ts`
- Create: `src/lib/pdf/readPdfInfo.ts`
- Create: `src/lib/pdf/createBookletPdf.ts`
- Create: `src/lib/pdf/createBookletPdf.test.ts`
- Create: `src/test/samplePdf.ts`

- [ ] **Step 1: Write failing PDF tests**

Create `src/test/samplePdf.ts`:

```ts
import { PDFDocument, rgb } from 'pdf-lib';

export async function createSamplePdf(pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();

  for (let index = 0; index < pageCount; index += 1) {
    const page = doc.addPage([300, 500]);
    page.drawText(`Page ${index + 1}`, {
      x: 40,
      y: 430,
      size: 32,
      color: rgb(0.1, 0.1, 0.1),
    });
  }

  return doc.save();
}
```

Create `src/lib/pdf/createBookletPdf.test.ts`:

```ts
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createSamplePdf } from '../../test/samplePdf';
import { A4_LANDSCAPE } from '../booklet/layout';
import { createBookletPdf } from './createBookletPdf';
import { readPdfInfo } from './readPdfInfo';

describe('readPdfInfo', () => {
  it('reads the page count from a PDF', async () => {
    const bytes = await createSamplePdf(3);

    await expect(readPdfInfo(new File([bytes], 'sample.pdf', { type: 'application/pdf' }))).resolves.toEqual({
      pageCount: 3,
    });
  });
});

describe('createBookletPdf', () => {
  it('creates A4 landscape output pages with even pages rotated', async () => {
    const input = await createSamplePdf(8);
    const output = await createBookletPdf(input, defaultBookletSettings);
    const outputDoc = await PDFDocument.load(output);

    expect(outputDoc.getPageCount()).toBe(4);
    expect(outputDoc.getPage(0).getWidth()).toBeCloseTo(A4_LANDSCAPE.width, 2);
    expect(outputDoc.getPage(0).getHeight()).toBeCloseTo(A4_LANDSCAPE.height, 2);
    expect(outputDoc.getPages().map((page) => page.getRotation().angle)).toEqual([0, 180, 0, 180]);
  });

  it('auto-pads non-multiple-of-four inputs', async () => {
    const input = await createSamplePdf(5);
    const output = await createBookletPdf(input, defaultBookletSettings);
    const outputDoc = await PDFDocument.load(output);

    expect(outputDoc.getPageCount()).toBe(4);
  });

  it('rejects strict mode for non-multiple-of-four inputs', async () => {
    const input = await createSamplePdf(5);

    await expect(
      createBookletPdf(input, {
        ...defaultBookletSettings,
        paddingMode: 'strict',
      }),
    ).rejects.toThrow('严格模式下，PDF 页数必须是 4 的倍数。');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm run test -- src/lib/pdf/createBookletPdf.test.ts
```

Expected: FAIL because `createBookletPdf` and `readPdfInfo` do not exist.

- [ ] **Step 3: Implement PDF error mapping**

Create `src/lib/pdf/pdfErrors.ts`:

```ts
export class UserVisiblePdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserVisiblePdfError';
  }
}

export function toUserVisiblePdfError(error: unknown): UserVisiblePdfError {
  if (error instanceof UserVisiblePdfError) {
    return error;
  }

  if (error instanceof Error) {
    const lowerMessage = error.message.toLowerCase();

    if (lowerMessage.includes('encrypted') || lowerMessage.includes('password')) {
      return new UserVisiblePdfError('文件无法读取，可能已损坏或受密码保护。');
    }

    if (error.name === 'BookletPlanError') {
      return new UserVisiblePdfError(error.message);
    }
  }

  return new UserVisiblePdfError('文件无法读取，可能已损坏或受密码保护。');
}
```

- [ ] **Step 4: Implement PDF reading and booklet generation**

Create `src/lib/pdf/readPdfInfo.ts`:

```ts
import { PDFDocument } from 'pdf-lib';
import { UserVisiblePdfError, toUserVisiblePdfError } from './pdfErrors';

export interface PdfInfo {
  pageCount: number;
}

export async function readPdfInfo(file: File): Promise<PdfInfo> {
  try {
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    const pageCount = doc.getPageCount();

    if (pageCount < 1) {
      throw new UserVisiblePdfError('这个 PDF 没有可处理的页面。');
    }

    return { pageCount };
  } catch (error) {
    throw toUserVisiblePdfError(error);
  }
}
```

Create `src/lib/pdf/createBookletPdf.ts`:

```ts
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
import { computePagePlacement, A4_LANDSCAPE } from '../booklet/layout';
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
```

- [ ] **Step 5: Run PDF tests**

Run:

```bash
npm run test -- src/lib/pdf/createBookletPdf.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit PDF generation**

Run:

```bash
git add src/lib/pdf src/test/samplePdf.ts
git commit -m "feat: generate booklet pdfs"
```

Expected: commit succeeds.

## Task 5: Preview Page Selection And Thumbnail Rendering

**Files:**
- Create: `src/lib/pdf/preview.ts`
- Create: `src/lib/pdf/preview.test.ts`
- Create: `src/lib/pdf/renderThumbnails.ts`

- [ ] **Step 1: Write failing preview selection tests**

Create `src/lib/pdf/preview.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { getPreviewPageNumbers } from './preview';

describe('getPreviewPageNumbers', () => {
  it('returns all page numbers when the output has four or fewer pages', () => {
    expect(getPreviewPageNumbers(4)).toEqual([1, 2, 3, 4]);
  });

  it('caps preview page numbers at four by default', () => {
    expect(getPreviewPageNumbers(12)).toEqual([1, 2, 3, 4]);
  });

  it('uses a custom limit when provided', () => {
    expect(getPreviewPageNumbers(12, 2)).toEqual([1, 2]);
  });

  it('returns an empty list for invalid page counts', () => {
    expect(getPreviewPageNumbers(0)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm run test -- src/lib/pdf/preview.test.ts
```

Expected: FAIL because `./preview` does not exist.

- [ ] **Step 3: Implement preview helpers**

Create `src/lib/pdf/preview.ts`:

```ts
export function getPreviewPageNumbers(outputPageCount: number, maxPages = 4): number[] {
  if (!Number.isInteger(outputPageCount) || outputPageCount < 1) {
    return [];
  }

  const count = Math.min(outputPageCount, maxPages);
  return Array.from({ length: count }, (_, index) => index + 1);
}
```

Create `src/lib/pdf/renderThumbnails.ts`:

```ts
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { getPreviewPageNumbers } from './preview';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export interface PdfThumbnail {
  pageNumber: number;
  dataUrl: string;
}

export async function renderPdfThumbnails(bytes: Uint8Array, maxPages = 4): Promise<PdfThumbnail[]> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const document = await loadingTask.promise;
  const pageNumbers = getPreviewPageNumbers(document.numPages, maxPages);
  const thumbnails: PdfThumbnail[] = [];

  for (const pageNumber of pageNumbers) {
    const page = await document.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 0.22 });
    const canvas = window.document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (!context) {
      continue;
    }

    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);

    await page.render({
      canvasContext: context,
      viewport,
    }).promise;

    thumbnails.push({
      pageNumber,
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  await document.destroy();
  return thumbnails;
}
```

- [ ] **Step 4: Run preview tests**

Run:

```bash
npm run test -- src/lib/pdf/preview.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit preview helpers**

Run:

```bash
git add src/lib/pdf/preview.ts src/lib/pdf/preview.test.ts src/lib/pdf/renderThumbnails.ts
git commit -m "feat: add pdf preview helpers"
```

Expected: commit succeeds.

## Task 6: ZIP Export And File Naming

**Files:**
- Create: `src/lib/download/fileNames.ts`
- Create: `src/lib/download/fileNames.test.ts`
- Create: `src/lib/download/zipResults.ts`
- Create: `src/lib/download/zipResults.test.ts`

- [ ] **Step 1: Write failing download tests**

Create `src/lib/download/fileNames.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildOutputFileName } from './fileNames';

describe('buildOutputFileName', () => {
  it('adds a booklet suffix before the extension', () => {
    expect(buildOutputFileName('绘本.pdf')).toBe('绘本-booklet.pdf');
  });

  it('handles names without an extension', () => {
    expect(buildOutputFileName('绘本')).toBe('绘本-booklet.pdf');
  });
});
```

Create `src/lib/download/zipResults.test.ts`:

```ts
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { createResultsZip } from './zipResults';

describe('createResultsZip', () => {
  it('creates a zip containing every successful result', async () => {
    const blob = await createResultsZip([
      { fileName: 'a-booklet.pdf', bytes: new Uint8Array([1, 2, 3]) },
      { fileName: 'b-booklet.pdf', bytes: new Uint8Array([4, 5, 6]) },
    ]);

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(['a-booklet.pdf', 'b-booklet.pdf']);
    await expect(zip.file('a-booklet.pdf')?.async('uint8array')).resolves.toEqual(new Uint8Array([1, 2, 3]));
  });

  it('rejects empty result lists', async () => {
    await expect(createResultsZip([])).rejects.toThrow('没有可打包的转换结果。');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm run test -- src/lib/download
```

Expected: FAIL because download modules do not exist.

- [ ] **Step 3: Implement file naming and ZIP creation**

Create `src/lib/download/fileNames.ts`:

```ts
export function buildOutputFileName(inputName: string): string {
  const trimmed = inputName.trim() || 'converted';
  const baseName = trimmed.toLowerCase().endsWith('.pdf') ? trimmed.slice(0, -4) : trimmed;
  return `${baseName}-booklet.pdf`;
}
```

Create `src/lib/download/zipResults.ts`:

```ts
import JSZip from 'jszip';

export interface ZipResultInput {
  fileName: string;
  bytes: Uint8Array;
}

export async function createResultsZip(results: ZipResultInput[]): Promise<Blob> {
  if (results.length === 0) {
    throw new Error('没有可打包的转换结果。');
  }

  const zip = new JSZip();

  for (const result of results) {
    zip.file(result.fileName, result.bytes);
  }

  return zip.generateAsync({ type: 'blob' });
}
```

- [ ] **Step 4: Run download tests**

Run:

```bash
npm run test -- src/lib/download
```

Expected: PASS.

- [ ] **Step 5: Commit download utilities**

Run:

```bash
git add src/lib/download
git commit -m "feat: add zip export utilities"
```

Expected: commit succeeds.

## Task 7: Task State And File Intake

**Files:**
- Create: `src/lib/tasks/taskTypes.ts`
- Create: `src/lib/tasks/taskReducer.ts`
- Create: `src/lib/tasks/taskReducer.test.ts`
- Create: `src/lib/tasks/fileIntake.ts`
- Create: `src/lib/tasks/fileIntake.test.ts`

- [ ] **Step 1: Write failing task tests**

Create `src/lib/tasks/taskReducer.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { taskReducer } from './taskReducer';
import type { ConversionTask } from './taskTypes';

function task(overrides: Partial<ConversionTask> = {}): ConversionTask {
  return {
    id: 'task-1',
    file: new File(['pdf'], 'book.pdf', { type: 'application/pdf' }),
    fileName: 'book.pdf',
    status: 'pending',
    settings: defaultBookletSettings,
    ...overrides,
  };
}

describe('taskReducer', () => {
  it('adds tasks', () => {
    const state = taskReducer([], { type: 'tasks-added', tasks: [task()] });
    expect(state).toHaveLength(1);
  });

  it('updates a task without changing other tasks', () => {
    const state = taskReducer([task(), task({ id: 'task-2', fileName: 'other.pdf' })], {
      type: 'task-updated',
      id: 'task-2',
      patch: { status: 'completed' },
    });

    expect(state[0].status).toBe('pending');
    expect(state[1].status).toBe('completed');
  });

  it('removes a task', () => {
    const state = taskReducer([task(), task({ id: 'task-2' })], {
      type: 'task-removed',
      id: 'task-1',
    });

    expect(state.map((item) => item.id)).toEqual(['task-2']);
  });

  it('clears all tasks', () => {
    expect(taskReducer([task()], { type: 'tasks-cleared' })).toEqual([]);
  });

  it('applies new settings only to tasks that are not completed or converting', () => {
    const nextSettings = {
      ...defaultBookletSettings,
      paddingMode: 'strict' as const,
      scalingMode: 'fill' as const,
    };
    const state = taskReducer(
      [
        task({ id: 'pending-task', status: 'pending' }),
        task({ id: 'converting-task', status: 'converting' }),
        task({ id: 'completed-task', status: 'completed' }),
        task({ id: 'failed-task', status: 'failed' }),
      ],
      { type: 'settings-applied-to-open-tasks', settings: nextSettings },
    );

    expect(state.find((item) => item.id === 'pending-task')?.settings).toEqual(nextSettings);
    expect(state.find((item) => item.id === 'failed-task')?.settings).toEqual(nextSettings);
    expect(state.find((item) => item.id === 'converting-task')?.settings).toEqual(defaultBookletSettings);
    expect(state.find((item) => item.id === 'completed-task')?.settings).toEqual(defaultBookletSettings);
  });
});
```

Create `src/lib/tasks/fileIntake.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createTasksFromFiles, filterPdfFiles } from './fileIntake';

describe('filterPdfFiles', () => {
  it('keeps PDFs and reports skipped files', () => {
    const pdf = new File(['pdf'], 'book.pdf', { type: 'application/pdf' });
    const text = new File(['txt'], 'notes.txt', { type: 'text/plain' });

    expect(filterPdfFiles([pdf, text])).toEqual({
      accepted: [pdf],
      rejected: [{ fileName: 'notes.txt', reason: '这个文件不是 PDF，已跳过。' }],
    });
  });
});

describe('createTasksFromFiles', () => {
  it('creates pending tasks with default settings', () => {
    const pdf = new File(['pdf'], 'book.pdf', { type: 'application/pdf' });
    const tasks = createTasksFromFiles([pdf], defaultBookletSettings);

    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      file: pdf,
      fileName: 'book.pdf',
      status: 'pending',
      settings: defaultBookletSettings,
    });
    expect(tasks[0].id).toMatch(/^task-/);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm run test -- src/lib/tasks
```

Expected: FAIL because task modules do not exist.

- [ ] **Step 3: Implement task types, reducer, and file intake**

Create `src/lib/tasks/taskTypes.ts`:

```ts
import type { BookletPlan, BookletSettings } from '../../types/booklet';
import type { PdfThumbnail } from '../pdf/renderThumbnails';

export type TaskStatus = 'pending' | 'reading' | 'ready' | 'converting' | 'completed' | 'failed';

export interface ConversionTask {
  id: string;
  file: File;
  fileName: string;
  status: TaskStatus;
  settings: BookletSettings;
  originalPageCount?: number;
  paddingPageCount?: number;
  paddedPageCount?: number;
  outputPageCount?: number;
  plan?: BookletPlan;
  outputBytes?: Uint8Array;
  outputFileName?: string;
  thumbnails?: PdfThumbnail[];
  errorMessage?: string;
}
```

Create `src/lib/tasks/taskReducer.ts`:

```ts
import type { BookletSettings } from '../../types/booklet';
import type { ConversionTask } from './taskTypes';

export type TaskAction =
  | { type: 'tasks-added'; tasks: ConversionTask[] }
  | { type: 'task-updated'; id: string; patch: Partial<ConversionTask> }
  | { type: 'task-removed'; id: string }
  | { type: 'tasks-cleared' }
  | { type: 'settings-applied-to-open-tasks'; settings: BookletSettings };

export function taskReducer(state: ConversionTask[], action: TaskAction): ConversionTask[] {
  switch (action.type) {
    case 'tasks-added':
      return [...state, ...action.tasks];
    case 'task-updated':
      return state.map((task) => (task.id === action.id ? { ...task, ...action.patch } : task));
    case 'task-removed':
      return state.filter((task) => task.id !== action.id);
    case 'tasks-cleared':
      return [];
    case 'settings-applied-to-open-tasks':
      return state.map((task) =>
        task.status === 'completed' || task.status === 'converting'
          ? task
          : {
              ...task,
              settings: action.settings,
              outputBytes: undefined,
              outputFileName: undefined,
              thumbnails: undefined,
              errorMessage: undefined,
            },
      );
    default:
      return state;
  }
}
```

Create `src/lib/tasks/fileIntake.ts`:

```ts
import type { BookletSettings } from '../../types/booklet';
import type { ConversionTask } from './taskTypes';

export interface RejectedFile {
  fileName: string;
  reason: string;
}

export interface FilteredFiles {
  accepted: File[];
  rejected: RejectedFile[];
}

export function filterPdfFiles(files: File[]): FilteredFiles {
  const accepted: File[] = [];
  const rejected: RejectedFile[] = [];

  for (const file of files) {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      accepted.push(file);
    } else {
      rejected.push({
        fileName: file.name,
        reason: '这个文件不是 PDF，已跳过。',
      });
    }
  }

  return { accepted, rejected };
}

export function createTasksFromFiles(files: File[], settings: BookletSettings): ConversionTask[] {
  return files.map((file) => ({
    id: `task-${crypto.randomUUID()}`,
    file,
    fileName: file.name,
    status: 'pending',
    settings,
  }));
}
```

- [ ] **Step 4: Run task tests**

Run:

```bash
npm run test -- src/lib/tasks
```

Expected: PASS.

- [ ] **Step 5: Commit task state**

Run:

```bash
git add src/lib/tasks
git commit -m "feat: add conversion task state"
```

Expected: commit succeeds.

## Task 8: React Tool UI

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/App.css`
- Create: `src/components/FileDropZone.tsx`
- Create: `src/components/SettingsPanel.tsx`
- Create: `src/components/TaskList.tsx`
- Create: `src/components/PreviewPanel.tsx`
- Create: `src/App.test.tsx`

- [ ] **Step 1: Write failing UI tests**

Create `src/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the tool surface as the first screen', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: '绘本小册子转换器' })).toBeInTheDocument();
    expect(screen.getByText('选择 PDF')).toBeInTheDocument();
    expect(screen.getByLabelText('补白模式')).toHaveValue('auto');
    expect(screen.getByLabelText('缩放模式')).toHaveValue('fit');
    expect(screen.getByLabelText('偶数输出页旋转 180 度')).toBeChecked();
  });

  it('lets the user change default settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('补白模式'), 'strict');
    await user.selectOptions(screen.getByLabelText('缩放模式'), 'fill');
    await user.click(screen.getByLabelText('偶数输出页旋转 180 度'));

    expect(screen.getByLabelText('补白模式')).toHaveValue('strict');
    expect(screen.getByLabelText('缩放模式')).toHaveValue('fill');
    expect(screen.getByLabelText('偶数输出页旋转 180 度')).not.toBeChecked();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
npm run test -- src/App.test.tsx
```

Expected: FAIL because the settings controls and file picker do not exist.

- [ ] **Step 3: Implement UI components**

Create `src/components/FileDropZone.tsx`:

```tsx
import { Upload } from 'lucide-react';

interface FileDropZoneProps {
  onFilesSelected: (files: File[]) => void;
}

export function FileDropZone({ onFilesSelected }: FileDropZoneProps) {
  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) {
      return;
    }

    onFilesSelected(Array.from(fileList));
  };

  return (
    <label
      className="drop-zone"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        handleFiles(event.dataTransfer.files);
      }}
    >
      <Upload aria-hidden="true" size={28} />
      <span className="drop-title">选择 PDF</span>
      <span className="drop-copy">点击选择或拖拽多个 PDF 到这里</span>
      <input
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={(event) => handleFiles(event.target.files)}
      />
    </label>
  );
}
```

Create `src/components/SettingsPanel.tsx`:

```tsx
import type { BookletSettings, PaddingMode, ScalingMode } from '../types/booklet';

interface SettingsPanelProps {
  settings: BookletSettings;
  onChange: (settings: BookletSettings) => void;
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  return (
    <section className="panel settings-panel" aria-label="转换设置">
      <label>
        <span>补白模式</span>
        <select
          aria-label="补白模式"
          value={settings.paddingMode}
          onChange={(event) =>
            onChange({
              ...settings,
              paddingMode: event.target.value as PaddingMode,
            })
          }
        >
          <option value="auto">自动补白到 4 的倍数</option>
          <option value="strict">严格模式，不足 4 的倍数时阻止导出</option>
        </select>
      </label>

      <label>
        <span>缩放模式</span>
        <select
          aria-label="缩放模式"
          value={settings.scalingMode}
          onChange={(event) =>
            onChange({
              ...settings,
              scalingMode: event.target.value as ScalingMode,
            })
          }
        >
          <option value="fit">适配完整页面，不裁切</option>
          <option value="fill">填满半页区域，允许裁切</option>
        </select>
      </label>

      <label className="check-row">
        <input
          type="checkbox"
          checked={settings.rotateEvenPages}
          onChange={(event) =>
            onChange({
              ...settings,
              rotateEvenPages: event.target.checked,
            })
          }
        />
        <span>偶数输出页旋转 180 度</span>
      </label>
    </section>
  );
}
```

Create `src/components/PreviewPanel.tsx`:

```tsx
import type { ConversionTask } from '../lib/tasks/taskTypes';

interface PreviewPanelProps {
  task: ConversionTask;
}

export function PreviewPanel({ task }: PreviewPanelProps) {
  if (!task.originalPageCount) {
    return null;
  }

  return (
    <div className="preview-panel">
      <dl>
        <div>
          <dt>原始页数</dt>
          <dd>{task.originalPageCount}</dd>
        </div>
        <div>
          <dt>补白页数</dt>
          <dd>{task.paddingPageCount ?? 0}</dd>
        </div>
        <div>
          <dt>输出页数</dt>
          <dd>{task.outputPageCount ?? '-'}</dd>
        </div>
        <div>
          <dt>缩放模式</dt>
          <dd>{task.settings.scalingMode === 'fit' ? '适配不裁切' : '填满可裁切'}</dd>
        </div>
      </dl>

      {task.thumbnails && task.thumbnails.length > 0 ? (
        <div className="thumbnail-grid">
          {task.thumbnails.map((thumbnail) => (
            <figure key={thumbnail.pageNumber}>
              <img src={thumbnail.dataUrl} alt={`输出第 ${thumbnail.pageNumber} 页预览`} />
              <figcaption>输出第 {thumbnail.pageNumber} 页</figcaption>
            </figure>
          ))}
        </div>
      ) : null}
    </div>
  );
}
```

Create `src/components/TaskList.tsx`:

```tsx
import { Download, RefreshCw, Trash2 } from 'lucide-react';
import type { ConversionTask } from '../lib/tasks/taskTypes';
import { PreviewPanel } from './PreviewPanel';

interface TaskListProps {
  tasks: ConversionTask[];
  onConvertTask: (task: ConversionTask) => void;
  onDownloadTask: (task: ConversionTask) => void;
  onRemoveTask: (id: string) => void;
}

const statusText: Record<ConversionTask['status'], string> = {
  pending: '待处理',
  reading: '读取中',
  ready: '待转换',
  converting: '转换中',
  completed: '已完成',
  failed: '失败',
};

export function TaskList({ tasks, onConvertTask, onDownloadTask, onRemoveTask }: TaskListProps) {
  if (tasks.length === 0) {
    return <p className="empty-state">还没有选择 PDF。</p>;
  }

  return (
    <div className="task-list">
      {tasks.map((task) => (
        <article className="task-card" key={task.id}>
          <div className="task-main">
            <div>
              <h2>{task.fileName}</h2>
              <p className={`status status-${task.status}`}>{statusText[task.status]}</p>
              {task.errorMessage ? <p className="error-text">{task.errorMessage}</p> : null}
            </div>
            <div className="task-actions">
              {task.status !== 'completed' ? (
                <button type="button" onClick={() => onConvertTask(task)} disabled={task.status === 'reading' || task.status === 'converting'}>
                  <RefreshCw size={16} aria-hidden="true" />
                  转换
                </button>
              ) : (
                <button type="button" onClick={() => onDownloadTask(task)}>
                  <Download size={16} aria-hidden="true" />
                  下载
                </button>
              )}
              <button type="button" className="icon-button" aria-label={`移除 ${task.fileName}`} onClick={() => onRemoveTask(task.id)}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <PreviewPanel task={task} />
        </article>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Wire the top-level app**

Replace `src/App.tsx` with:

```tsx
import { useReducer, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Download, Files, Play, Trash2 } from 'lucide-react';
import { FileDropZone } from './components/FileDropZone';
import { SettingsPanel } from './components/SettingsPanel';
import { TaskList } from './components/TaskList';
import { createBookletPlan } from './lib/booklet/pagination';
import { buildOutputFileName } from './lib/download/fileNames';
import { createResultsZip } from './lib/download/zipResults';
import { createBookletPdf } from './lib/pdf/createBookletPdf';
import { renderPdfThumbnails } from './lib/pdf/renderThumbnails';
import { createTasksFromFiles, filterPdfFiles } from './lib/tasks/fileIntake';
import { taskReducer } from './lib/tasks/taskReducer';
import type { ConversionTask } from './lib/tasks/taskTypes';
import { defaultBookletSettings, type BookletSettings } from './types/booklet';

export default function App() {
  const [settings, setSettings] = useState<BookletSettings>(defaultBookletSettings);
  const [tasks, dispatch] = useReducer(taskReducer, []);
  const [notice, setNotice] = useState<string>('');

  const updateSettings = (nextSettings: BookletSettings) => {
    setSettings(nextSettings);
    dispatch({ type: 'settings-applied-to-open-tasks', settings: nextSettings });
  };

  const handleFilesSelected = (files: File[]) => {
    const filtered = filterPdfFiles(files);
    const nextTasks = createTasksFromFiles(filtered.accepted, settings);

    if (nextTasks.length > 0) {
      dispatch({ type: 'tasks-added', tasks: nextTasks });
    }

    setNotice(filtered.rejected.map((file) => `${file.fileName}：${file.reason}`).join('\n'));
  };

  const convertTask = async (task: ConversionTask) => {
    dispatch({ type: 'task-updated', id: task.id, patch: { status: 'reading', errorMessage: undefined } });

    try {
      const bytes = new Uint8Array(await task.file.arrayBuffer());
      const sourceDoc = await PDFDocument.load(bytes);
      const realPlan = createBookletPlan(sourceDoc.getPageCount(), task.settings);

      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'converting',
          originalPageCount: realPlan.originalPageCount,
          paddingPageCount: realPlan.paddingPageCount,
          paddedPageCount: realPlan.paddedPageCount,
          outputPageCount: realPlan.outputPageCount,
          plan: realPlan,
        },
      });

      const outputBytes = await createBookletPdf(bytes, task.settings);
      const outputDoc = await PDFDocument.load(outputBytes);
      const thumbnails = await renderPdfThumbnails(outputBytes, 4);

      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'completed',
          originalPageCount: realPlan.originalPageCount,
          paddingPageCount: realPlan.paddingPageCount,
          paddedPageCount: realPlan.paddedPageCount,
          outputPageCount: outputDoc.getPageCount(),
          plan: realPlan,
          outputBytes,
          outputFileName: buildOutputFileName(task.fileName),
          thumbnails,
        },
      });
    } catch (error) {
      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : '处理失败，请尝试单独处理该文件。',
        },
      });
    }
  };

  const downloadTask = (task: ConversionTask) => {
    if (!task.outputBytes || !task.outputFileName) {
      return;
    }

    downloadBlob(new Blob([task.outputBytes], { type: 'application/pdf' }), task.outputFileName);
  };

  const downloadZip = async () => {
    const results = tasks
      .filter((task) => task.status === 'completed' && task.outputBytes && task.outputFileName)
      .map((task) => ({
        fileName: task.outputFileName as string,
        bytes: task.outputBytes as Uint8Array,
      }));

    try {
      const zip = await createResultsZip(results);
      downloadBlob(zip, 'picbook-booklets.zip');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'ZIP 生成失败。');
    }
  };

  const completedCount = tasks.filter((task) => task.status === 'completed').length;
  const convertibleTasks = tasks.filter((task) => task.status !== 'completed' && task.status !== 'reading' && task.status !== 'converting');

  return (
    <main className="app-shell">
      <section className="hero-panel" aria-labelledby="app-title">
        <div>
          <p className="eyebrow">本地处理 · 不上传 PDF</p>
          <h1 id="app-title">绘本小册子转换器</h1>
          <p className="intro">
            批量选择 PDF，转换成 A4 横向双面小册子排布，并自动旋转偶数输出页。
          </p>
        </div>
      </section>

      <section className="workspace">
        <SettingsPanel settings={settings} onChange={updateSettings} />
        <FileDropZone onFilesSelected={handleFilesSelected} />
      </section>

      {notice ? <pre className="notice">{notice}</pre> : null}

      <section className="batch-bar" aria-label="批量操作">
        <div>
          <Files size={18} aria-hidden="true" />
          <span>{tasks.length} 个任务，{completedCount} 个已完成</span>
        </div>
        <button type="button" onClick={() => void Promise.all(convertibleTasks.map(convertTask))} disabled={convertibleTasks.length === 0}>
          <Play size={16} aria-hidden="true" />
          转换全部
        </button>
        <button type="button" onClick={() => void downloadZip()} disabled={completedCount === 0}>
          <Download size={16} aria-hidden="true" />
          下载 ZIP
        </button>
        <button type="button" onClick={() => dispatch({ type: 'tasks-cleared' })} disabled={tasks.length === 0}>
          <Trash2 size={16} aria-hidden="true" />
          清空列表
        </button>
      </section>

      <TaskList
        tasks={tasks}
        onConvertTask={(task) => void convertTask(task)}
        onDownloadTask={downloadTask}
        onRemoveTask={(id) => dispatch({ type: 'task-removed', id })}
      />
    </main>
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
```

- [ ] **Step 5: Replace app styling**

Replace `src/App.css` with:

```css
:root {
  font-family:
    Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
    sans-serif;
  color: #18202f;
  background: #f6f7f9;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-width: 320px;
  min-height: 100vh;
}

button,
input,
select {
  font: inherit;
}

button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px solid #c8d0dc;
  border-radius: 8px;
  background: #ffffff;
  color: #18202f;
  cursor: pointer;
}

button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.app-shell {
  width: min(1180px, calc(100vw - 32px));
  margin: 0 auto;
  padding: 32px 0;
}

.hero-panel {
  display: flex;
  align-items: center;
  min-height: 160px;
  border-bottom: 1px solid #d7dce5;
}

.eyebrow {
  margin: 0 0 8px;
  color: #506070;
  font-size: 14px;
}

h1 {
  margin: 0;
  font-size: 42px;
  line-height: 1.05;
  letter-spacing: 0;
}

.intro {
  max-width: 720px;
  margin: 16px 0 0;
  color: #506070;
  line-height: 1.7;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(280px, 360px) 1fr;
  gap: 16px;
  margin-top: 24px;
}

.panel,
.drop-zone,
.task-card,
.batch-bar,
.notice {
  border: 1px solid #d7dce5;
  border-radius: 8px;
  background: #ffffff;
}

.settings-panel {
  display: grid;
  gap: 14px;
  padding: 18px;
}

.settings-panel label {
  display: grid;
  gap: 6px;
  color: #506070;
  font-size: 14px;
}

.settings-panel select {
  min-height: 38px;
  border: 1px solid #c8d0dc;
  border-radius: 8px;
  padding: 0 10px;
  background: #ffffff;
  color: #18202f;
}

.check-row {
  grid-template-columns: auto 1fr;
  align-items: center;
}

.drop-zone {
  display: grid;
  min-height: 190px;
  place-items: center;
  align-content: center;
  gap: 8px;
  padding: 24px;
  color: #506070;
  cursor: pointer;
}

.drop-zone input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.drop-title {
  color: #18202f;
  font-size: 22px;
  font-weight: 700;
}

.drop-copy {
  text-align: center;
}

.notice {
  margin-top: 16px;
  padding: 12px;
  color: #7a3f00;
  white-space: pre-wrap;
}

.batch-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  padding: 12px;
}

.batch-bar > div {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #506070;
}

.task-list {
  display: grid;
  gap: 12px;
  margin-top: 16px;
}

.empty-state {
  margin: 24px 0 0;
  color: #506070;
}

.task-card {
  padding: 16px;
}

.task-main {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
}

.task-main h2 {
  margin: 0;
  font-size: 18px;
}

.status {
  margin: 6px 0 0;
  color: #506070;
}

.status-completed {
  color: #17613a;
}

.status-failed,
.error-text {
  color: #9a3412;
}

.task-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.icon-button {
  width: 36px;
  padding: 0;
}

.preview-panel {
  margin-top: 14px;
  border-top: 1px solid #e4e8ef;
  padding-top: 14px;
}

.preview-panel dl {
  display: grid;
  grid-template-columns: repeat(4, minmax(120px, 1fr));
  gap: 10px;
  margin: 0;
}

.preview-panel dt {
  color: #506070;
  font-size: 13px;
}

.preview-panel dd {
  margin: 4px 0 0;
  font-weight: 700;
}

.thumbnail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.thumbnail-grid figure {
  margin: 0;
}

.thumbnail-grid img {
  display: block;
  width: 100%;
  border: 1px solid #d7dce5;
  border-radius: 6px;
  background: #ffffff;
}

.thumbnail-grid figcaption {
  margin-top: 4px;
  color: #506070;
  font-size: 13px;
}

@media (max-width: 760px) {
  h1 {
    font-size: 30px;
  }

  .workspace {
    grid-template-columns: 1fr;
  }

  .task-main {
    flex-direction: column;
  }

  .preview-panel dl {
    grid-template-columns: repeat(2, minmax(120px, 1fr));
  }
}
```

- [ ] **Step 6: Run UI tests and typecheck**

Run:

```bash
npm run test -- src/App.test.tsx
npm run lint
```

Expected: PASS.

- [ ] **Step 7: Commit UI**

Run:

```bash
git add src/App.tsx src/App.css src/App.test.tsx src/components
git commit -m "feat: build booklet tool interface"
```

Expected: commit succeeds.

## Task 9: Final Integration, Verification, And README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Add README usage notes**

Create `README.md`:

```md
# Picbook Studio

浏览器本地绘本 PDF 小册子转换工具。

## 功能

- 批量选择本地 PDF。
- 每个 PDF 独立转换为 A4 横向小册子排布。
- 默认自动补白到 4 的倍数。
- 默认将偶数输出页整体旋转 180 度。
- 支持适配不裁切和填满可裁切两种缩放模式。
- 支持单独下载转换结果。
- 支持将成功转换的结果打包为 ZIP。

## 隐私

PDF 文件只在浏览器本地处理，不上传到服务器。

## 开发

```bash
npm install
npm run dev
```

## 验证

```bash
npm run test
npm run lint
npm run build
```
```

- [ ] **Step 2: Run the full verification suite**

Run:

```bash
npm run test
npm run lint
npm run build
```

Expected:

- All Vitest suites pass.
- TypeScript exits successfully.
- Vite build exits successfully and writes `dist/`.

- [ ] **Step 3: Start the dev server**

Run:

```bash
npm run dev
```

Expected: Vite prints a local URL, usually `http://127.0.0.1:5173/`.

- [ ] **Step 4: Browser smoke test**

Use the Browser plugin to open the dev-server URL and verify:

- The first screen is the tool, not a landing page.
- The title is `绘本小册子转换器`.
- The file drop zone is visible.
- The default settings show automatic padding, fit/no-crop scaling, and even-page rotation enabled.
- The batch bar shows zero tasks before file selection.
- The layout is readable at desktop width and mobile width.

- [ ] **Step 5: Manual PDF acceptance test**

Create or use an 8-page sample PDF. In the running app:

1. Select the 8-page PDF.
2. Convert it.
3. Confirm the task shows original page count 8 and output page count 4.
4. Download the result.
5. Open the result in a PDF viewer and verify output pages are `8 | 1`, `2 | 7`, `6 | 3`, `4 | 5`.
6. Confirm output pages 2 and 4 are rotated 180 degrees.

Then test a 5-page sample PDF:

1. Select the 5-page PDF.
2. Convert it with automatic padding.
3. Confirm the task shows 3 padding pages and 4 output pages.
4. Switch to strict mode and retry with the 5-page PDF.
5. Confirm the app blocks conversion with a readable error.

- [ ] **Step 6: Commit final integration**

Run:

```bash
git add README.md
git commit -m "docs: add usage and finalize integration"
```

Expected: commit succeeds.

## Plan Self-Review

Spec coverage:

- Multiple local PDFs: Task 7 file intake and Task 8 UI.
- Independent tasks: Task 7 reducer and Task 8 task list.
- A4 landscape booklet output: Task 3 layout and Task 4 PDF generation.
- Auto-padding and strict mode: Task 2 tests and Task 4 tests.
- Even output page rotation: Task 2 plan flags and Task 4 PDF rotation test.
- Fit and fill scaling: Task 3 placement tests and Task 4 clipped drawing.
- Summary and thumbnails: Task 5 preview helpers and Task 8 preview panel.
- Individual downloads and ZIP: Task 6 utilities and Task 8 app actions.
- Local-only processing: architecture and README.
- Clear errors: Task 4 PDF error mapping, Task 7 rejected files, Task 8 task error display.

Residual implementation risks:

- `pdf-lib` clipping operator imports should be verified during Task 4 typecheck.
- PDF.js canvas rendering should be verified in a real browser during Task 9.
- Manual acceptance must confirm printed page ordering visually, because PDF content placement is difficult to assert fully from unit tests.
