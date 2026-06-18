# Sticky Progress Design

## Goal

Add a sticky progress summary to the booklet converter so batch conversion progress and completion are visible without scrolling through task cards.

## Behavior

- Hide the progress summary when there are no tasks.
- Show a sticky summary below the app header when at least one task exists.
- Calculate progress from existing task statuses:
  - `completed` counts as done.
  - `reading` and `converting` count as active.
  - `failed` counts as failed.
  - total is all tasks.
- Show a horizontal progress bar with `completed / total` as its value.
- During work, show copy that communicates active processing and counts.
- When all tasks complete with no failures, show a success notification: `全部转换完成`.
- When failures exist, keep the summary visible and include failed counts.

## Architecture

Create a focused React component that receives aggregate counts and renders the sticky UI. `App.tsx` already computes task counts, so the new component should reuse that data instead of adding new task state.

## Testing

Add React Testing Library coverage in `src/App.test.tsx` for:

- Progress summary is absent before files are added.
- Progress summary appears after tasks are added.
- Active conversion state is visible during conversion.
- Completion notification appears after conversion succeeds.

