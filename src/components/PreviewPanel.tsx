import type { ConversionTask } from '../lib/tasks/taskTypes';

interface PreviewPanelProps {
  task: ConversionTask;
}

export function PreviewPanel({ task }: PreviewPanelProps) {
  const hasPageSummary =
    task.originalPageCount !== undefined ||
    task.paddingPageCount !== undefined ||
    task.outputPageCount !== undefined;
  const thumbnails = task.thumbnails ?? [];

  if (!hasPageSummary && thumbnails.length === 0) {
    return null;
  }

  return (
    <div className="preview-panel">
      {hasPageSummary ? (
        <dl className="preview-summary" aria-label={`${task.fileName} 页面摘要`}>
          <div>
            <dt>源文件</dt>
            <dd>{formatPageCount(task.originalPageCount)}</dd>
          </div>
          <div>
            <dt>补白</dt>
            <dd>{formatPageCount(task.paddingPageCount)}</dd>
          </div>
          <div>
            <dt>输出</dt>
            <dd>{formatPageCount(task.outputPageCount)}</dd>
          </div>
        </dl>
      ) : null}

      {thumbnails.length > 0 ? (
        <div className="thumbnail-grid" aria-label={`${task.fileName} 输出预览`}>
          {thumbnails.map((thumbnail) => (
            <figure className="thumbnail" key={`${task.id}-${thumbnail.pageNumber}`}>
              <img src={thumbnail.dataUrl} alt={`${task.fileName} 输出第 ${thumbnail.pageNumber} 页预览`} />
              <figcaption>第 {thumbnail.pageNumber} 页</figcaption>
            </figure>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function formatPageCount(pageCount: number | undefined): string {
  return pageCount === undefined ? '-' : `${pageCount} 页`;
}
