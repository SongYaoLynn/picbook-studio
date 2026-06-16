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
        task.status === 'completed' || task.status === 'converting' || task.status === 'reading'
          ? task
          : {
              ...task,
              settings: action.settings,
              status: 'pending',
              originalPageCount: undefined,
              paddingPageCount: undefined,
              paddedPageCount: undefined,
              outputPageCount: undefined,
              plan: undefined,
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
