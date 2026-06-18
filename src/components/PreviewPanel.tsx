import type { ConversionTask } from '../lib/tasks/taskTypes';
import {
  describePaddingMode,
  describePageSourceMode,
  describeRotationSetting,
  describeScalingMode,
} from '../lib/booklet/labels';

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
            <dt>文件</dt>
            <dd>{task.fileName}</dd>
          </div>
          <div>
            <dt>PDF 页数</dt>
            <dd>{formatPageCount(task.pdfPageCount ?? task.originalPageCount)}</dd>
          </div>
          <div>
            <dt>书页数</dt>
            <dd>{formatPageCount(task.originalPageCount)}</dd>
          </div>
          <div>
            <dt>补白页数</dt>
            <dd>{formatPageCount(task.paddingPageCount)}</dd>
          </div>
          <div>
            <dt>补白后页数</dt>
            <dd>{formatPageCount(task.paddedPageCount)}</dd>
          </div>
          <div>
            <dt>输出页数</dt>
            <dd>{formatPageCount(task.outputPageCount)}</dd>
          </div>
          <div>
            <dt>纸张</dt>
            <dd>A4 横向</dd>
          </div>
          <div>
            <dt>补白模式</dt>
            <dd>{describePaddingMode(task.settings.paddingMode)}</dd>
          </div>
          <div>
            <dt>缩放模式</dt>
            <dd>{describeScalingMode(task.settings.scalingMode)}</dd>
          </div>
          <div>
            <dt>页面来源</dt>
            <dd>{describePageSourceMode(task.settings.pageSourceMode)}</dd>
          </div>
          <div>
            <dt>偶数页旋转</dt>
            <dd>{describeRotationSetting(task.settings)}</dd>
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
