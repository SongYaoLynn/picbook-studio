import { CheckCircle2, LoaderCircle, XCircle } from 'lucide-react';

interface ProgressSummaryProps {
  total: number;
  completed: number;
  active: number;
  failed: number;
}

export function ProgressSummary({ total, completed, active, failed }: ProgressSummaryProps) {
  if (total === 0) {
    return null;
  }

  const progress = Math.round((completed / total) * 100);
  const message = getProgressMessage({ total, completed, active, failed });
  const tone = getProgressTone({ total, completed, active, failed });
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'danger' ? XCircle : LoaderCircle;

  return (
    <section className={`progress-summary progress-summary--${tone}`} aria-label="批量转换进度">
      <div className="progress-summary__content">
        <div className="progress-summary__status" role="status" aria-live="polite">
          <Icon aria-hidden="true" size={18} />
          <strong>{message}</strong>
        </div>
        <div className="progress-summary__counts" aria-label="任务进度统计">
          <span>{completed}/{total} 已完成</span>
          <span>{active} 处理中</span>
          <span>{failed} 失败</span>
        </div>
      </div>

      <div
        className="progress-summary__bar"
        role="progressbar"
        aria-label="转换完成进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
    </section>
  );
}

function getProgressMessage({
  total,
  completed,
  active,
  failed,
}: Pick<ProgressSummaryProps, 'total' | 'completed' | 'active' | 'failed'>): string {
  if (completed === total && failed === 0) {
    return '全部转换完成';
  }

  if (active > 0) {
    return `正在处理 ${active} 个任务`;
  }

  if (failed > 0) {
    return `已完成 ${completed} 个，失败 ${failed} 个`;
  }

  return '等待转换';
}

function getProgressTone({
  total,
  completed,
  active,
  failed,
}: Pick<ProgressSummaryProps, 'total' | 'completed' | 'active' | 'failed'>): 'neutral' | 'active' | 'success' | 'danger' {
  if (completed === total && failed === 0) {
    return 'success';
  }

  if (failed > 0 && active === 0) {
    return 'danger';
  }

  if (active > 0) {
    return 'active';
  }

  return 'neutral';
}
