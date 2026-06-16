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
