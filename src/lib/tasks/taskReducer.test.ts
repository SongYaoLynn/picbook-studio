import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { taskReducer } from './taskReducer';
import type { ConversionTask } from './taskTypes';

const nextSettings = {
  ...defaultBookletSettings,
  paddingMode: 'strict' as const,
  scalingMode: 'fill' as const,
};

const derivedResultFields = {
  originalPageCount: 5,
  paddingPageCount: 3,
  paddedPageCount: 8,
  outputPageCount: 4,
  plan: {
    originalPageCount: 5,
    paddingPageCount: 3,
    paddedPageCount: 8,
    outputPageCount: 4,
    spreads: [
      {
        outputPageNumber: 1,
        left: { sourcePageNumber: null, side: 'left' as const },
        right: { sourcePageNumber: 1, side: 'right' as const },
        rotate: false,
      },
    ],
  },
  outputBytes: new Uint8Array([1, 2, 3]),
  outputFileName: 'old-booklet.pdf',
  thumbnails: [{ pageNumber: 1, dataUrl: 'data:image/png;base64,old', width: 120, height: 180 }],
  errorMessage: 'Previous conversion failed.',
};

const clearedDerivedResultFields = {
  originalPageCount: undefined,
  paddingPageCount: undefined,
  paddedPageCount: undefined,
  outputPageCount: undefined,
  plan: undefined,
  outputBytes: undefined,
  outputFileName: undefined,
  thumbnails: undefined,
  errorMessage: undefined,
};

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

  it('does not change reading, converting, or completed tasks when applying new settings', () => {
    const readingTask = task({ id: 'reading-task', status: 'reading', ...derivedResultFields });
    const convertingTask = task({ id: 'converting-task', status: 'converting', ...derivedResultFields });
    const completedTask = task({ id: 'completed-task', status: 'completed', ...derivedResultFields });

    const state = taskReducer(
      [readingTask, convertingTask, completedTask],
      { type: 'settings-applied-to-open-tasks', settings: nextSettings },
    );

    expect(state).toEqual([readingTask, convertingTask, completedTask]);
  });

  it('resets failed and ready tasks when applying new settings', () => {
    const state = taskReducer(
      [
        task({ id: 'failed-task', status: 'failed', ...derivedResultFields }),
        task({ id: 'ready-task', status: 'ready', ...derivedResultFields }),
      ],
      { type: 'settings-applied-to-open-tasks', settings: nextSettings },
    );

    expect(state.find((item) => item.id === 'failed-task')).toMatchObject({
      settings: nextSettings,
      status: 'pending',
      ...clearedDerivedResultFields,
    });
    expect(state.find((item) => item.id === 'ready-task')).toMatchObject({
      settings: nextSettings,
      status: 'pending',
      ...clearedDerivedResultFields,
    });
  });
});
