import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import * as createBookletPdfModule from './lib/pdf/createBookletPdf';
import { createSamplePdf } from './test/samplePdf';

vi.mock('./lib/pdf/renderThumbnails', () => ({
  renderPdfThumbnails: vi.fn(async () => [
    {
      pageNumber: 1,
      dataUrl: 'data:image/png;base64,preview',
    },
  ]),
}));

describe('App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:mock-download'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  it('renders the tool surface as the first screen', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: '绘本小册子转换器' })).toBeInTheDocument();
    expect(screen.getByText('选择 PDF')).toBeInTheDocument();
    expect(screen.getByLabelText('补白模式')).toHaveValue('auto');
    expect(screen.getByRole('option', { name: '自动补白到 4 的倍数' })).toBeInTheDocument();
    expect(screen.getByLabelText('缩放模式')).toHaveValue('fit');
    expect(screen.getByRole('option', { name: '适配完整页面，不裁切' })).toBeInTheDocument();
    expect(screen.getByLabelText('偶数输出页旋转 180 度')).toBeChecked();
  });

  it('lets the user change default settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('补白模式'), 'strict');
    await user.selectOptions(screen.getByLabelText('缩放模式'), 'fill');
    await user.click(screen.getByLabelText('偶数输出页旋转 180 度'));

    expect(screen.getByLabelText('补白模式')).toHaveValue('strict');
    expect(screen.getByLabelText('缩放模式')).toHaveValue('fill');
    expect(screen.getByLabelText('偶数输出页旋转 180 度')).not.toBeChecked();
  });

  it('adds dropped PDFs and reports skipped files', () => {
    render(<App />);

    const pdf = new File(['pdf'], 'story.pdf', { type: 'application/pdf' });
    const notes = new File(['notes'], 'notes.txt', { type: 'text/plain' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [pdf, notes],
      },
    });

    expect(screen.getByText('story.pdf')).toBeInTheDocument();
    expect(screen.getByText(/1 个任务/)).toBeInTheDocument();
    expect(screen.getByText(/notes.txt/)).toBeInTheDocument();
  });

  it('reads imported PDF info and shows the full preview summary before conversion', async () => {
    render(<App />);

    const pdfBytes = await createSamplePdf(5);
    const pdf = new File([pdfBytes], 'story.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [pdf],
      },
    });

    expect(await screen.findByText('待转换')).toBeInTheDocument();
    expect(screen.getByText('源 5 页，补白 3 页，补白后 8 页，输出 4 页')).toBeInTheDocument();
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('story.pdf');
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('A4 横向');
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('自动补白到 4 的倍数');
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('适配完整页面，不裁切');
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('已开启');
  });

  it('recomputes an imported task summary when global settings change', async () => {
    const user = userEvent.setup();
    render(<App />);

    const pdfBytes = await createSamplePdf(8);
    const pdf = new File([pdfBytes], 'story.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [pdf],
      },
    });

    expect(await screen.findByText('源 8 页，补白 0 页，补白后 8 页，输出 4 页')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('补白模式'), 'strict');
    await user.selectOptions(screen.getByLabelText('缩放模式'), 'fill');
    await user.click(screen.getByLabelText('偶数输出页旋转 180 度'));

    expect(screen.getByText('源 8 页，补白 0 页，补白后 8 页，输出 4 页')).toBeInTheDocument();
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('严格模式，页数不足 4 的倍数时阻止导出');
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('填满半页区域，允许裁切边缘');
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('未开启');
  });

  it('disables settings while a conversion is active', async () => {
    const user = userEvent.setup();
    const outputBytes = await createSamplePdf(8);
    let resolveConversion: (bytes: Uint8Array) => void = () => {};
    const conversionPromise = new Promise<Uint8Array>((resolve) => {
      resolveConversion = resolve;
    });
    vi.spyOn(createBookletPdfModule, 'createBookletPdf').mockReturnValue(conversionPromise);

    render(<App />);

    const pdfBytes = await createSamplePdf(8);
    const pdf = new File([pdfBytes], 'story.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [pdf],
      },
    });

    expect(await screen.findByText('待转换')).toBeInTheDocument();

    const taskCard = screen.getByRole('heading', { name: 'story.pdf' }).closest('article');
    expect(taskCard).not.toBeNull();
    await user.click(within(taskCard as HTMLElement).getByRole('button', { name: '转换' }));

    await waitFor(() => {
      expect(screen.getByLabelText('补白模式')).toBeDisabled();
    });
    expect(screen.getByLabelText('缩放模式')).toBeDisabled();
    expect(screen.getByLabelText('偶数输出页旋转 180 度')).toBeDisabled();

    resolveConversion(outputBytes);

    await waitFor(() => {
      expect(screen.getByLabelText('补白模式')).not.toBeDisabled();
    });
  });

  it('labels failed tasks as retryable and maps unreadable PDFs to readable errors', async () => {
    render(<App />);

    const pdf = new File([new Uint8Array([1, 2, 3])], 'broken.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [pdf],
      },
    });

    expect(await screen.findByText('文件无法读取，可能已损坏或受密码保护。')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /重试/ })).toBeInTheDocument();
  });

  it('shows a zip fallback link and clears it when the task is removed', async () => {
    const user = userEvent.setup();
    render(<App />);

    await addAndConvertPdfTask(user);

    await user.click(screen.getByRole('button', { name: '下载 ZIP' }));

    const fallbackLink = await screen.findByRole('link', { name: '如果没有自动下载，请点击这里' });
    expect(fallbackLink).toHaveAttribute('href', 'blob:mock-download');
    expect(fallbackLink).toHaveAttribute('download', 'booklet-results.zip');
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();

    const taskCard = screen.getByRole('heading', { name: 'story.pdf' }).closest('article');
    expect(taskCard).not.toBeNull();

    await user.click(within(taskCard as HTMLElement).getByRole('button', { name: '移除' }));

    expect(screen.queryByRole('heading', { name: 'story.pdf' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '如果没有自动下载，请点击这里' })).not.toBeInTheDocument();
  });
});

async function addAndConvertPdfTask(user: ReturnType<typeof userEvent.setup>) {
  const outputBytes = await createSamplePdf(8);
  vi.spyOn(createBookletPdfModule, 'createBookletPdf').mockResolvedValue(outputBytes);

  const pdfBytes = await createSamplePdf(8);
  const pdf = new File([pdfBytes], 'story.pdf', { type: 'application/pdf' });

  fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
    dataTransfer: {
      files: [pdf],
    },
  });

  expect(await screen.findByText('待转换')).toBeInTheDocument();

  const taskCard = screen.getByRole('heading', { name: 'story.pdf' }).closest('article');
  expect(taskCard).not.toBeNull();
  await user.click(within(taskCard as HTMLElement).getByRole('button', { name: '转换' }));

  expect(await screen.findByText('已完成')).toBeInTheDocument();
}
