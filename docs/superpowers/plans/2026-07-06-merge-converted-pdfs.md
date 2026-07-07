# Merge Converted PDFs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a separate one-click action that merges successfully converted booklet PDFs into one downloadable PDF.

**Architecture:** Add a tested filename helper in `src/lib/download/fileNames.ts`, then wire a new `合并转换结果` button in `src/App.tsx` that collects converted output blobs and reuses `mergePdfs`. Keep the existing source PDF range merge button and ZIP behavior unchanged.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Testing Library, pdf-lib.

## Global Constraints

- Keep `合并 PDF` merging original imported PDFs by selected range.
- Add a separate `合并转换结果` action for converted output blobs only.
- Merge converted outputs in current task list order.
- Enable converted-result merge only when at least one converted output exists.
- Use `mergePdfs` for the final PDF merge.
- Reuse existing batch status, error, auto-download, and fallback-link UI patterns.
- Do not change booklet conversion output generation.

---

### Task 1: Converted Merge Filename Helper

**Files:**
- Modify: `src/lib/download/fileNames.test.ts`
- Modify: `src/lib/download/fileNames.ts`

**Interfaces:**
- Produces: `buildMergedPdfFileName(outputFileNames: string[], mergedAt?: Date): string`

- [ ] **Step 1: Write failing filename tests**

Add tests that expect:

```ts
expect(buildMergedPdfFileName(['story-booklet.pdf'], downloadedAt)).toBe('story-merged-0706-101112.pdf');
expect(buildMergedPdfFileName(['story-booklet.pdf', 'cover-booklet.pdf'], downloadedAt)).toBe(
  'story等2个-merged-0706-101112.pdf',
);
expect(buildMergedPdfFileName([], downloadedAt)).toBe('booklet-results-merged-0706-101112.pdf');
expect(buildMergedPdfFileName(['story:/chapter*1?-booklet.pdf'], downloadedAt)).toBe(
  'story-chapter-1-merged-0706-101112.pdf',
);
```

- [ ] **Step 2: Run the filename tests and confirm they fail**

Run: `npm test -- src/lib/download/fileNames.test.ts`

Expected: FAIL because `buildMergedPdfFileName` is not exported.

- [ ] **Step 3: Implement the helper**

Export `buildMergedPdfFileName` from `src/lib/download/fileNames.ts`, sharing the existing cleaning, truncation, timestamp, and booklet-suffix removal helpers.

- [ ] **Step 4: Run the filename tests and confirm they pass**

Run: `npm test -- src/lib/download/fileNames.test.ts`

Expected: PASS.

### Task 2: Converted Merge UI

**Files:**
- Modify: `src/App.test.tsx`
- Modify: `src/App.tsx`
- Modify: `README.md`

**Interfaces:**
- Consumes: `buildMergedPdfFileName(outputFileNames: string[], mergedAt?: Date): string`
- Consumes: `mergePdfs(inputs: Array<ArrayBuffer | Uint8Array>): Promise<Uint8Array>`

- [ ] **Step 1: Write failing App test**

Add a test that converts two PDF tasks with distinct mocked output bytes, clicks `合并转换结果`, verifies `mergePdfs` receives the two converted byte arrays in task order, and verifies the fallback link downloads `first等2个-merged-0706-101112.pdf`.

- [ ] **Step 2: Run the App test and confirm it fails**

Run: `npm test -- src/App.test.tsx`

Expected: FAIL because the `合并转换结果` button does not exist.

- [ ] **Step 3: Implement the UI and handler**

Import `buildMergedPdfFileName`, add `mergeConvertedResults`, render the new button next to existing batch actions, disable it when `counts.downloadable === 0 || isMerging`, and store the fallback in `mergedDownload`.

- [ ] **Step 4: Update README**

Add a feature bullet for directly merging converted results.

- [ ] **Step 5: Run the App test and confirm it passes**

Run: `npm test -- src/App.test.tsx`

Expected: PASS.

### Task 3: Verification

**Files:**
- Verify: all changed files.

- [ ] **Step 1: Run full tests**

Run: `npm test`

Expected: PASS.

- [ ] **Step 2: Run type/lint checks**

Run: `npm run lint`

Expected: PASS.

- [ ] **Step 3: Run production build**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 4: Review diff**

Run: `git diff -- src/App.tsx src/App.test.tsx src/lib/download/fileNames.ts src/lib/download/fileNames.test.ts README.md docs/superpowers/specs/2026-07-06-merge-converted-pdfs-design.md docs/superpowers/plans/2026-07-06-merge-converted-pdfs.md`

Expected: Diff only contains the converted-PDF merge feature and docs.
