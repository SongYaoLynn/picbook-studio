import { useMemo, useReducer, useState } from 'react';
import { Archive, FileStack, Merge, Play, Trash2 } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { FileDropZone } from './components/FileDropZone';
import { ProgressSummary } from './components/ProgressSummary';
import { SettingsPanel } from './components/SettingsPanel';
import { TaskList } from './components/TaskList';
import { createBookletPlanForSourcePages, getLogicalSourcePagesFromDocument } from './lib/booklet/pageSource';
import { buildMergedPdfFileName, buildOutputFileName, buildZipFileName } from './lib/download/fileNames';
import { createResultsZip } from './lib/download/zipResults';
import { createBookletPdf } from './lib/pdf/createBookletPdf';
import { loadPdfDocumentAllowingPermissionEncryption } from './lib/pdf/loadPdfDocument';
import { mergePdfs } from './lib/pdf/mergePdfs';
import { toUserVisiblePdfError, UserVisiblePdfError } from './lib/pdf/pdfErrors';
import { createTasksFromFiles, filterPdfFiles, type RejectedFile } from './lib/tasks/fileIntake';
import { taskReducer } from './lib/tasks/taskReducer';
import type { ConversionTask } from './lib/tasks/taskTypes';
import { defaultBookletSettings, type BookletSettings } from './types/booklet';

function App() {
  const [settings, setSettings] = useState<BookletSettings>(defaultBookletSettings);
  const [tasks, dispatch] = useReducer(taskReducer, []);
  const [rejectedFiles, setRejectedFiles] = useState<RejectedFile[]>([]);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [isZipGenerating, setIsZipGenerating] = useState(false);
  const [zipDownload, setZipDownload] = useState<{ url: string; fileName: string } | null>(null);
  const [isMerging, setIsMerging] = useState(false);
  const [mergedDownload, setMergedDownload] = useState<{ url: string; fileName: string } | null>(null);
  const [mergeRangeStart, setMergeRangeStart] = useState('1');
  const [mergeRangeEnd, setMergeRangeEnd] = useState('0');

  const counts = useMemo(() => {
    const completed = tasks.filter((task) => task.status === 'completed').length;
    const active = tasks.filter((task) => task.status === 'reading' || task.status === 'converting').length;

    return {
      total: tasks.length,
      completed,
      active,
      failed: tasks.filter((task) => task.status === 'failed').length,
      downloadable: tasks.filter((task) => task.downloadUrl).length,
    };
  }, [tasks]);

  function handleSettingsChange(nextSettings: BookletSettings) {
    clearBatchDownloads();
    setSettings(nextSettings);
    dispatch({ type: 'settings-applied-to-open-tasks', settings: nextSettings });
  }

  function handleFilesSelected(files: File[]) {
    clearBatchDownloads();
    const filtered = filterPdfFiles(files);
    const nextTasks = createTasksFromFiles(filtered.accepted, settings);

    if (nextTasks.length > 0) {
      dispatch({ type: 'tasks-added', tasks: nextTasks });
      setMergeRangeEnd(String(tasks.length + nextTasks.length));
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
          outputBlob: undefined,
          downloadUrl: undefined,
          outputFileName: undefined,
          thumbnails: undefined,
        },
      });

      const bytes = new Uint8Array(await task.file.arrayBuffer());
      const sourceDoc = await loadPdfDocumentAllowingPermissionEncryption(bytes);
      const pdfPageCount = sourceDoc.getPageCount();
      const logicalSourcePages = getLogicalSourcePagesFromDocument(sourceDoc, task.settings);
      const plan = createBookletPlanForSourcePages(logicalSourcePages, task.settings);

      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'ready',
          pdfPageCount,
          logicalPageCount: logicalSourcePages.length,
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
          errorMessage: getReadablePdfReadErrorMessage(error),
          pdfPageCount: undefined,
          logicalPageCount: undefined,
          originalPageCount: undefined,
          paddingPageCount: undefined,
          paddedPageCount: undefined,
          outputPageCount: undefined,
          plan: undefined,
          outputBlob: undefined,
          downloadUrl: undefined,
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
      clearBatchDownloads();
      setBatchError(null);
      revokeTaskDownload(task);
      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'reading',
          errorMessage: undefined,
          outputBlob: undefined,
          downloadUrl: undefined,
          outputFileName: undefined,
          thumbnails: undefined,
        },
      });

      const bytes = new Uint8Array(await task.file.arrayBuffer());
      const sourceDoc = await loadPdfDocumentAllowingPermissionEncryption(bytes);
      const pdfPageCount = sourceDoc.getPageCount();
      const logicalSourcePages = getLogicalSourcePagesFromDocument(sourceDoc, task.settings);
      const realPlan = createBookletPlanForSourcePages(logicalSourcePages, task.settings);

      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'converting',
          pdfPageCount,
          logicalPageCount: logicalSourcePages.length,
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
      const outputBlob = new Blob([outputBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      const downloadUrl = URL.createObjectURL(outputBlob);

      dispatch({
        type: 'task-updated',
        id: task.id,
        patch: {
          status: 'completed',
          outputBlob,
          downloadUrl,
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
          outputBlob: undefined,
          downloadUrl: undefined,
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

    if (!task?.downloadUrl || !task.outputFileName) {
      return;
    }

    triggerDownload(task.downloadUrl, task.outputFileName);
  }

  async function downloadZip() {
    if (isZipGenerating) {
      return;
    }

    const results = tasks
      .filter((task): task is ConversionTask & { outputBlob: Blob; outputFileName: string } =>
        Boolean(task.outputBlob && task.outputFileName),
      )
      .map((task) => ({
        fileName: task.outputFileName,
        blob: task.outputBlob,
      }));

    try {
      setIsZipGenerating(true);
      setBatchError(null);
      clearBatchDownloads();
      const zipBlob = await createResultsZip(results);
      const fileName = buildZipFileName(results.map((result) => result.fileName));
      const url = URL.createObjectURL(zipBlob);

      triggerDownload(url, fileName);
      setZipDownload({ url, fileName });
    } catch (error) {
      setBatchError(getReadableErrorMessage(error));
    } finally {
      setIsZipGenerating(false);
    }
  }

  async function mergeAllTasks() {
    if (isMerging) {
      return;
    }

    try {
      const range = getMergeRange(mergeRangeStart, mergeRangeEnd, tasks.length);

      setIsMerging(true);
      setBatchError(null);
      clearBatchDownloads();
      const selectedTasks = tasks.slice(range.start - 1, range.end);
      const inputs = await Promise.all(selectedTasks.map(async (task) => new Uint8Array(await task.file.arrayBuffer())));
      const mergedBytes = await mergePdfs(inputs);
      const outputBlob = new Blob([mergedBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      const fileName = `${range.start}-${range.end}.pdf`;
      const url = URL.createObjectURL(outputBlob);

      triggerDownload(url, fileName);
      setMergedDownload({ url, fileName });
    } catch (error) {
      setBatchError(getReadableErrorMessage(error));
    } finally {
      setIsMerging(false);
    }
  }

  async function mergeConvertedResults() {
    if (isMerging) {
      return;
    }

    const results = tasks.filter((task): task is ConversionTask & { outputBlob: Blob; outputFileName: string } =>
      Boolean(task.outputBlob && task.outputFileName),
    );

    try {
      setIsMerging(true);
      setBatchError(null);
      clearBatchDownloads();
      const inputs = await Promise.all(results.map(async (task) => new Uint8Array(await task.outputBlob.arrayBuffer())));
      const mergedBytes = await mergePdfs(inputs);
      const outputBlob = new Blob([mergedBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
      const fileName = buildMergedPdfFileName(results.map((result) => result.outputFileName));
      const url = URL.createObjectURL(outputBlob);

      triggerDownload(url, fileName);
      setMergedDownload({ url, fileName });
    } catch (error) {
      setBatchError(getReadableErrorMessage(error));
    } finally {
      setIsMerging(false);
    }
  }

  function clearTasks() {
    clearBatchDownloads();
    tasks.forEach(revokeTaskDownload);
    dispatch({ type: 'tasks-cleared' });
    setMergeRangeStart('1');
    setMergeRangeEnd('0');
    setRejectedFiles([]);
    setBatchError(null);
  }

  function removeTask(taskId: string) {
    clearBatchDownloads();
    const task = tasks.find((item) => item.id === taskId);
    revokeTaskDownload(task);
    dispatch({ type: 'task-removed', id: taskId });
    const nextCount = Math.max(0, tasks.length - 1);
    setMergeRangeEnd(String(nextCount));
  }

  function clearZipDownload() {
    setZipDownload((previousDownload) => {
      if (previousDownload) {
        URL.revokeObjectURL(previousDownload.url);
      }

      return null;
    });
  }

  function clearMergedDownload() {
    setMergedDownload((previousDownload) => {
      if (previousDownload) {
        URL.revokeObjectURL(previousDownload.url);
      }

      return null;
    });
  }

  function clearBatchDownloads() {
    clearZipDownload();
    clearMergedDownload();
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">本地处理 · 批量转换</p>
          <h1>绘本小册子转换器</h1>
        </div>
      </header>

      <ProgressSummary total={counts.total} completed={counts.completed} active={counts.active} failed={counts.failed} />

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
                disabled={counts.total === 0 || counts.active > 0 || isMerging}
                onClick={mergeAllTasks}
              >
                <Merge aria-hidden="true" size={16} />
                {isMerging ? '合并中...' : '合并 PDF'}
              </button>
              <button
                type="button"
                className="button"
                disabled={counts.downloadable === 0 || counts.active > 0 || isMerging}
                onClick={mergeConvertedResults}
              >
                <FileStack aria-hidden="true" size={16} />
                {isMerging ? '合并中...' : '合并转换结果'}
              </button>
              <button
                type="button"
                className="button"
                disabled={counts.downloadable === 0 || isZipGenerating}
                onClick={downloadZip}
              >
                <Archive aria-hidden="true" size={16} />
                {isZipGenerating ? '生成中...' : '下载 ZIP'}
              </button>
              <button type="button" className="button button--ghost" disabled={counts.total === 0} onClick={clearTasks}>
                <Trash2 aria-hidden="true" size={16} />
                清空列表
              </button>
            </div>
          </div>

          <div className="merge-range" aria-label="PDF 合并范围">
            <label htmlFor="merge-range-start">
              起始序号
              <input
                id="merge-range-start"
                min={1}
                type="number"
                value={mergeRangeStart}
                onChange={(event) => setMergeRangeStart(event.target.value)}
              />
            </label>
            <label htmlFor="merge-range-end">
              结束序号
              <input
                id="merge-range-end"
                min={1}
                type="number"
                value={mergeRangeEnd}
                onChange={(event) => setMergeRangeEnd(event.target.value)}
              />
            </label>
          </div>

          {batchError ? <p className="batch-error">{batchError}</p> : null}
          {isMerging ? <p className="batch-status">正在合并 PDF...</p> : null}
          {mergedDownload ? (
            <p className="batch-status">
              PDF 已合并。
              <a href={mergedDownload.url} download={mergedDownload.fileName}>
                如果没有自动下载，请点击这里
              </a>
            </p>
          ) : null}
          {isZipGenerating ? <p className="batch-status">正在生成 ZIP...</p> : null}
          {zipDownload ? (
            <p className="batch-status">
              ZIP 已生成。
              <a href={zipDownload.url} download={zipDownload.fileName}>
                如果没有自动下载，请点击这里
              </a>
            </p>
          ) : null}

          <TaskList
            tasks={tasks}
            onConvertTask={convertTaskById}
            onDownloadTask={downloadTask}
            onRemoveTask={removeTask}
          />
        </section>
      </div>
    </main>
  );
}

function triggerDownload(url: string, fileName: string) {
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
}

function revokeTaskDownload(task: ConversionTask | undefined) {
  if (task?.downloadUrl) {
    URL.revokeObjectURL(task.downloadUrl);
  }
}

function getMergeRange(startValue: string, endValue: string, taskCount: number): { start: number; end: number } {
  const start = Number(startValue);
  const end = Number(endValue);

  if (!Number.isInteger(start) || start < 1) {
    throw new UserVisiblePdfError('起始序号必须大于等于 1。');
  }

  if (!Number.isInteger(end) || end < start) {
    throw new UserVisiblePdfError('结束序号必须大于等于起始序号。');
  }

  if (end > taskCount) {
    throw new UserVisiblePdfError('结束序号不能超过当前文件数量。');
  }

  return { start, end };
}

function getReadableErrorMessage(error: unknown): string {
  return toUserVisiblePdfError(error, '处理失败，请重试。').message;
}

function getReadablePdfReadErrorMessage(error: unknown): string {
  return toUserVisiblePdfError(error).message;
}

export default App;
