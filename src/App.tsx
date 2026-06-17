import { useMemo, useReducer, useState } from 'react';
import { Archive, Play, Trash2 } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { FileDropZone } from './components/FileDropZone';
import { SettingsPanel } from './components/SettingsPanel';
import { TaskList } from './components/TaskList';
import { createBookletPlan } from './lib/booklet/pagination';
import { buildOutputFileName } from './lib/download/fileNames';
import { createResultsZip } from './lib/download/zipResults';
import { createBookletPdf } from './lib/pdf/createBookletPdf';
import { toUserVisiblePdfError } from './lib/pdf/pdfErrors';
import { readPdfInfo } from './lib/pdf/readPdfInfo';
import { createTasksFromFiles, filterPdfFiles, type RejectedFile } from './lib/tasks/fileIntake';
import { taskReducer } from './lib/tasks/taskReducer';
import type { ConversionTask } from './lib/tasks/taskTypes';
import { defaultBookletSettings, type BookletSettings } from './types/booklet';

function App() {
  const [settings, setSettings] = useState<BookletSettings>(defaultBookletSettings);
  const [tasks, dispatch] = useReducer(taskReducer, []);
  const [rejectedFiles, setRejectedFiles] = useState<RejectedFile[]>([]);
  const [batchError, setBatchError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const completed = tasks.filter((task) => task.status === 'completed').length;
    const active = tasks.filter((task) => task.status === 'reading' || task.status === 'converting').length;

    return {
      total: tasks.length,
      completed,
      active,
      failed: tasks.filter((task) => task.status === 'failed').length,
      downloadable: tasks.filter((task) => task.outputBytes).length,
    };
  }, [tasks]);

  function handleSettingsChange(nextSettings: BookletSettings) {
    setSettings(nextSettings);
    dispatch({ type: 'settings-applied-to-open-tasks', settings: nextSettings });
  }

  function handleFilesSelected(files: File[]) {
    const filtered = filterPdfFiles(files);
    const nextTasks = createTasksFromFiles(filtered.accepted, settings);

    if (nextTasks.length > 0) {
      dispatch({ type: 'tasks-added', tasks: nextTasks });
      nextTasks.forEach((task) => {
        void readTaskInfo(task);
      });
    }

    setRejectedFiles(filtered.rejected);
    setBatchError(null);
  }

  async function readTaskInfo(task: ConversionTask) {
    try {
      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'reading',
          errorMessage: undefined,
          outputBytes: undefined,
          outputFileName: undefined,
          thumbnails: undefined,
        },
      });

      const { pageCount } = await readPdfInfo(task.file);
      const plan = createBookletPlan(pageCount, task.settings);

      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'ready',
          originalPageCount: plan.originalPageCount,
          paddingPageCount: plan.paddingPageCount,
          paddedPageCount: plan.paddedPageCount,
          outputPageCount: plan.outputPageCount,
          plan,
        },
      });
    } catch (error) {
      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'failed',
          errorMessage: getReadableErrorMessage(error),
          originalPageCount: undefined,
          paddingPageCount: undefined,
          paddedPageCount: undefined,
          outputPageCount: undefined,
          plan: undefined,
          outputBytes: undefined,
          outputFileName: undefined,
          thumbnails: undefined,
        },
      });
    }
  }

  async function convertTaskById(taskId: string) {
    const task = tasks.find((item) => item.id === taskId);

    if (!task || task.status === 'reading' || task.status === 'converting') {
      return;
    }

    await convertTask(task);
  }

  async function convertTask(task: ConversionTask) {
    try {
      setBatchError(null);
      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'reading',
          errorMessage: undefined,
          outputBytes: undefined,
          outputFileName: undefined,
          thumbnails: undefined,
        },
      });

      const bytes = new Uint8Array(await task.file.arrayBuffer());
      const sourceDoc = await PDFDocument.load(bytes);
      const sourcePageCount = sourceDoc.getPageCount();
      const realPlan = createBookletPlan(sourcePageCount, task.settings);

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
      const outputPageCount = outputDoc.getPageCount();
      const { renderPdfThumbnails } = await import('./lib/pdf/renderThumbnails');
      const thumbnails = await renderPdfThumbnails(outputBytes, 4);

      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'completed',
          outputBytes,
          outputFileName: buildOutputFileName(task.fileName),
          thumbnails,
          outputPageCount,
        },
      });
    } catch (error) {
      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'failed',
          errorMessage: getReadableErrorMessage(error),
          outputBytes: undefined,
          outputFileName: undefined,
          thumbnails: undefined,
        },
      });
    }
  }

  async function convertAllTasks() {
    const convertibleTasks = tasks.filter(
      (task) => task.status !== 'reading' && task.status !== 'converting' && task.status !== 'completed',
    );

    for (const task of convertibleTasks) {
      await convertTask(task);
    }
  }

  function downloadTask(taskId: string) {
    const task = tasks.find((item) => item.id === taskId);

    if (!task?.outputBytes || !task.outputFileName) {
      return;
    }

    downloadBlob(new Blob([toBlobPart(task.outputBytes)], { type: 'application/pdf' }), task.outputFileName);
  }

  async function downloadZip() {
    const results = tasks
      .filter((task): task is ConversionTask & { outputBytes: Uint8Array; outputFileName: string } =>
        Boolean(task.outputBytes && task.outputFileName),
      )
      .map((task) => ({
        fileName: task.outputFileName,
        bytes: task.outputBytes,
      }));

    try {
      setBatchError(null);
      const zipBlob = await createResultsZip(results);
      downloadBlob(zipBlob, 'booklet-results.zip');
    } catch (error) {
      setBatchError(getReadableErrorMessage(error));
    }
  }

  function clearTasks() {
    dispatch({ type: 'tasks-cleared' });
    setRejectedFiles([]);
    setBatchError(null);
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">本地处理 · 批量转换</p>
          <h1>绘本小册子转换器</h1>
        </div>
      </header>

      <div className="tool-layout">
        <aside className="tool-sidebar" aria-label="工具设置">
          <SettingsPanel settings={settings} disabled={counts.active > 0} onSettingsChange={handleSettingsChange} />
          <FileDropZone onFilesSelected={handleFilesSelected} />

          {rejectedFiles.length > 0 ? (
            <div className="notice" role="status">
              <strong>已跳过 {rejectedFiles.length} 个文件</strong>
              <ul>
                {rejectedFiles.map((file) => (
                  <li key={`${file.fileName}-${file.reason}`}>
                    {file.fileName}: {file.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>

        <section className="workspace" aria-label="转换任务">
          <div className="batch-bar">
            <div className="batch-counts" aria-live="polite">
              <strong>{counts.total} 个任务</strong>
              <span>{counts.completed} 已完成</span>
              <span>{counts.failed} 失败</span>
              <span>{counts.active} 处理中</span>
            </div>
            <div className="batch-actions">
              <button
                type="button"
                className="button button--primary"
                disabled={counts.total === 0 || counts.active > 0}
                onClick={convertAllTasks}
              >
                <Play aria-hidden="true" size={16} />
                全部转换
              </button>
              <button
                type="button"
                className="button"
                disabled={counts.downloadable === 0}
                onClick={downloadZip}
              >
                <Archive aria-hidden="true" size={16} />
                下载 ZIP
              </button>
              <button type="button" className="button button--ghost" disabled={counts.total === 0} onClick={clearTasks}>
                <Trash2 aria-hidden="true" size={16} />
                清空列表
              </button>
            </div>
          </div>

          {batchError ? <p className="batch-error">{batchError}</p> : null}

          <TaskList
            tasks={tasks}
            onConvertTask={convertTaskById}
            onDownloadTask={downloadTask}
            onRemoveTask={(taskId) => dispatch({ type: 'task-removed', id: taskId })}
          />
        </section>
      </div>
    </main>
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function toBlobPart(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function getReadableErrorMessage(error: unknown): string {
  return toUserVisiblePdfError(error, '处理失败，请重试。').message;
}

export default App;
