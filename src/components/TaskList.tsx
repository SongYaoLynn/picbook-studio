import { Download, FileText, Play, Trash2 } from 'lucide-react';
import { describePaddingMode, describePageSourceMode, describeScalingMode } from '../lib/booklet/labels';
import type { ConversionTask, TaskStatus } from '../lib/tasks/taskTypes';
import { PreviewPanel } from './PreviewPanel';

interface TaskListProps {
  tasks: ConversionTask[];
  onConvertTask: (taskId: string) => void;
  onDownloadTask: (taskId: string) => void;
  onRemoveTask: (taskId: string) => void;
}

const statusLabels: Record<TaskStatus, string> = {
  pending: '待处理',
  reading: '读取中',
  ready: '待转换',
  converting: '转换中',
  completed: '已完成',
  failed: '失败',
};

export function TaskList({ tasks, onConvertTask, onDownloadTask, onRemoveTask }: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <section className="empty-state" aria-label="任务列表">
        <FileText aria-hidden="true" size={26} />
        <p>还没有 PDF 任务。</p>
      </section>
    );
  }

  return (
    <section className="task-list" aria-label="任务列表">
      {tasks.map((task) => (
        <article className="task-card" key={task.id}>
          <div className="task-card__main">
            <div className="task-card__title-row">
              <FileText aria-hidden="true" size={20} />
              <div className="task-card__title-block">
                <h2>{task.fileName}</h2>
                <p>{summarizeTask(task)}</p>
              </div>
            </div>
            <span className={`status-pill status-pill--${task.status}`}>{statusLabels[task.status]}</span>
          </div>

          {task.errorMessage ? <p className="task-error">{task.errorMessage}</p> : null}

          <PreviewPanel task={task} />

          <div className="task-actions">
            <button
              type="button"
              className="button"
              disabled={task.status === 'reading' || task.status === 'converting'}
              onClick={() => onConvertTask(task.id)}
            >
              <Play aria-hidden="true" size={16} />
              {task.status === 'failed' ? '重试' : '转换'}
            </button>
            <button
              type="button"
              className="button"
              disabled={!task.downloadUrl}
              onClick={() => onDownloadTask(task.id)}
            >
              <Download aria-hidden="true" size={16} />
              下载
            </button>
            <button type="button" className="button button--ghost" onClick={() => onRemoveTask(task.id)}>
              <Trash2 aria-hidden="true" size={16} />
              移除
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}

function summarizeTask(task: ConversionTask): string {
  if (task.outputPageCount !== undefined) {
    if (task.settings.pageSourceMode === 'split-wide-pages') {
      return `PDF ${task.pdfPageCount ?? '-'} 页，书页 ${task.logicalPageCount ?? task.originalPageCount ?? '-'} 页，补白 ${
        task.paddingPageCount ?? '-'
      } 页，补白后 ${task.paddedPageCount ?? '-'} 页，输出 ${task.outputPageCount} 页`;
    }

    return `源 ${task.originalPageCount ?? '-'} 页，补白 ${task.paddingPageCount ?? '-'} 页，补白后 ${
      task.paddedPageCount ?? '-'
    } 页，输出 ${task.outputPageCount} 页`;
  }

  if (task.originalPageCount !== undefined) {
    return `源 ${task.originalPageCount} 页，等待转换`;
  }

  return `${formatFileSize(task.file.size)} · ${describeSettings(task)}`;
}

function describeSettings(task: ConversionTask): string {
  const rotateText = task.settings.rotateEvenPages ? '旋转偶数页' : '不旋转偶数页';
  return `${describePaddingMode(task.settings.paddingMode)} · ${describeScalingMode(task.settings.scalingMode)} · ${describePageSourceMode(task.settings.pageSourceMode)} · ${rotateText}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(1)} KB`;
  }

  return `${(kilobytes / 1024).toFixed(1)} MB`;
}
