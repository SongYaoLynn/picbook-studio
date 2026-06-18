import type { BookletSettings } from '../../types/booklet';
import { createBookletPlan } from '../booklet/pagination';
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
        task.status === 'completed' || task.status === 'converting' || task.status === 'reading'
          ? task
          : applySettingsToOpenTask(task, action.settings),
      );
    default:
      return state;
  }
}

function applySettingsToOpenTask(task: ConversionTask, settings: BookletSettings): ConversionTask {
  const clearedTask = {
    ...task,
    settings,
    outputBlob: undefined,
    downloadUrl: undefined,
    outputFileName: undefined,
    thumbnails: undefined,
    errorMessage: undefined,
  };

  if (task.originalPageCount === undefined) {
    return {
      ...clearedTask,
      status: 'pending',
      pdfPageCount: undefined,
      logicalPageCount: undefined,
      originalPageCount: undefined,
      paddingPageCount: undefined,
      paddedPageCount: undefined,
      outputPageCount: undefined,
      plan: undefined,
    };
  }

  try {
    const sourcePageCount = task.logicalPageCount ?? task.originalPageCount;
    const plan = createBookletPlan(sourcePageCount, settings);

    return {
      ...clearedTask,
      status: 'ready',
      logicalPageCount: sourcePageCount,
      originalPageCount: plan.originalPageCount,
      paddingPageCount: plan.paddingPageCount,
      paddedPageCount: plan.paddedPageCount,
      outputPageCount: plan.outputPageCount,
      plan,
    };
  } catch (error) {
    return {
      ...clearedTask,
      status: 'failed',
      logicalPageCount: task.logicalPageCount,
      paddingPageCount: undefined,
      paddedPageCount: undefined,
      outputPageCount: undefined,
      plan: undefined,
      errorMessage: error instanceof Error ? error.message : '无法按当前设置处理这个 PDF。',
    };
  }
}
