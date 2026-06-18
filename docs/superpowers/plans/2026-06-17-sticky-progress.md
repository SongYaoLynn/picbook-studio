# Sticky Progress Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a sticky batch progress summary and completion notification to the booklet converter.

**Architecture:** Reuse aggregate task counts from `App.tsx` and render them through a focused `ProgressSummary` component. Keep conversion state unchanged; this is a presentation layer addition backed by existing statuses.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, React Testing Library, lucide-react.

## Global Constraints

- Work in the existing dirty workspace without reverting unrelated user changes.
- Use TDD: add failing UI coverage before production code.
- Do not add new dependencies.
- Keep the UI compact, sticky, and usable on mobile.

---

### Task 1: Sticky Progress Summary

**Files:**
- Create: `src/components/ProgressSummary.tsx`
- Modify: `src/App.tsx`
- Modify: `src/App.css`
- Test: `src/App.test.tsx`

**Interfaces:**
- Consumes: `counts` object from `App.tsx` with `total`, `completed`, `active`, `failed`, and `downloadable` numeric fields.
- Produces: `ProgressSummary` React component with props `{ total: number; completed: number; active: number; failed: number }`.

- [ ] **Step 1: Write failing tests**

Add tests to `src/App.test.tsx` that assert:

```tsx
expect(screen.queryByLabelText('批量转换进度')).not.toBeInTheDocument();
expect(await screen.findByLabelText('批量转换进度')).toBeInTheDocument();
expect(screen.getByRole('status')).toHaveTextContent('正在处理');
expect(screen.getByRole('status')).toHaveTextContent('全部转换完成');
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/App.test.tsx`

Expected: FAIL because the progress summary does not exist yet.

- [ ] **Step 3: Implement minimal component and wiring**

Create `ProgressSummary`, import it in `App.tsx`, render it below the header, and pass existing counts.

- [ ] **Step 4: Add focused styles**

Add `.progress-summary` styles to `src/App.css` using `position: sticky`, a progress track, count text, and compact responsive wrapping.

- [ ] **Step 5: Run focused tests**

Run: `npm test -- src/App.test.tsx`

Expected: PASS for the App test file.

- [ ] **Step 6: Run project verification**

Run: `npm test`

Expected: PASS for all test files.

