import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import * as createBookletPdfModule from './lib/pdf/createBookletPdf';
import * as mergePdfsModule from './lib/pdf/mergePdfs';
import { createSampleMixedSpreadPdf, createSamplePdf } from './test/samplePdf';

vi.mock('./lib/pdf/renderThumbnails', () => ({
  renderPdfThumbnails: vi.fn(async () => [
    {
      pageNumber: 1,
      dataUrl: 'data:image/png;base64,preview',
    },
  ]),
}));

describe('App', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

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
    expect(screen.getByLabelText('页面来源')).toHaveValue('pdf-pages');
    expect(screen.getByRole('option', { name: '按 PDF 页面处理' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: '宽页拆成左右书页' })).toBeInTheDocument();
    expect(screen.getByLabelText('偶数输出页旋转 180 度')).toBeChecked();
  });

  it('lets the user change default settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('补白模式'), 'strict');
    await user.selectOptions(screen.getByLabelText('缩放模式'), 'fill');
    await user.selectOptions(screen.getByLabelText('页面来源'), 'split-wide-pages');
    await user.click(screen.getByLabelText('偶数输出页旋转 180 度'));

    expect(screen.getByLabelText('补白模式')).toHaveValue('strict');
    expect(screen.getByLabelText('缩放模式')).toHaveValue('fill');
    expect(screen.getByLabelText('页面来源')).toHaveValue('split-wide-pages');
    expect(screen.getByLabelText('偶数输出页旋转 180 度')).not.toBeChecked();
  });

  it('adds dropped PDFs and reports skipped files', async () => {
    render(<App />);

    expect(screen.queryByLabelText('批量转换进度')).not.toBeInTheDocument();

    const pdf = new File(['pdf'], 'story.pdf', { type: 'application/pdf' });
    const notes = new File(['notes'], 'notes.txt', { type: 'text/plain' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [pdf, notes],
      },
    });

    expect(screen.getByText('story.pdf')).toBeInTheDocument();
    expect(within(screen.getByLabelText('转换任务')).getByText(/1 个任务/)).toBeInTheDocument();
    expect(screen.getByText(/notes.txt/)).toBeInTheDocument();
    expect(screen.getByLabelText('批量转换进度')).toBeInTheDocument();
    expect(await screen.findByText('文件无法读取，可能已损坏或受密码保护。')).toBeInTheDocument();
  });

  it('adds PDFs selected from a folder including nested subfolders', async () => {
    render(<App />);

    const rootPdf = new File(['pdf'], 'root.pdf', { type: 'application/pdf' });
    const nestedPdf = new File(['pdf'], 'nested.pdf', { type: 'application/pdf' });
    const notes = new File(['notes'], 'notes.txt', { type: 'text/plain' });
    Object.defineProperty(rootPdf, 'webkitRelativePath', { value: 'picture-books/root.pdf' });
    Object.defineProperty(nestedPdf, 'webkitRelativePath', { value: 'picture-books/chapter-1/nested.pdf' });
    Object.defineProperty(notes, 'webkitRelativePath', { value: 'picture-books/chapter-1/notes.txt' });

    const folderInput = screen.getByLabelText('选择包含 PDF 的文件夹');
    expect(folderInput).toHaveAttribute('webkitdirectory');

    fireEvent.change(folderInput, {
      target: {
        files: [rootPdf, nestedPdf, notes],
      },
    });

    expect(screen.getByText('root.pdf')).toBeInTheDocument();
    expect(screen.getByText('nested.pdf')).toBeInTheDocument();
    expect(within(screen.getByLabelText('转换任务')).getByText(/2 个任务/)).toBeInTheDocument();
    expect(screen.getByText(/notes.txt/)).toBeInTheDocument();
    expect(await screen.findAllByText('文件无法读取，可能已损坏或受密码保护。')).toHaveLength(2);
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
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('按 PDF 页面处理');
    expect(screen.getByLabelText('story.pdf 页面摘要')).toHaveTextContent('已开启');
  });

  it('summarizes mixed single/spread PDFs by logical book pages when wide-page splitting is enabled', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('页面来源'), 'split-wide-pages');

    const pdfBytes = await createSampleMixedSpreadPdf();
    const pdf = new File([pdfBytes], 'waking-up.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [pdf],
      },
    });

    expect(await screen.findByText('待转换')).toBeInTheDocument();
    expect(screen.getByText('PDF 3 页，书页 5 页，补白 3 页，补白后 8 页，输出 4 页')).toBeInTheDocument();
    expect(screen.getByLabelText('waking-up.pdf 页面摘要')).toHaveTextContent('PDF 页数3 页');
    expect(screen.getByLabelText('waking-up.pdf 页面摘要')).toHaveTextContent('书页数5 页');
    expect(screen.getByLabelText('waking-up.pdf 页面摘要')).toHaveTextContent('宽页拆成左右书页');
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
    expect(screen.getByLabelText('页面来源')).toBeDisabled();
    expect(screen.getByLabelText('偶数输出页旋转 180 度')).toBeDisabled();

    resolveConversion(outputBytes);

    await waitFor(() => {
      expect(screen.getByLabelText('补白模式')).not.toBeDisabled();
    });
  });

  it('keeps sticky batch progress visible during conversion and announces success', async () => {
    const user = userEvent.setup();
    const outputBytes = await createSamplePdf(8);
    let resolveConversion: (bytes: Uint8Array) => void = () => {};
    const conversionPromise = new Promise<Uint8Array>((resolve) => {
      resolveConversion = resolve;
    });
    vi.spyOn(createBookletPdfModule, 'createBookletPdf').mockReturnValue(conversionPromise);

    render(<App />);

    expect(screen.queryByLabelText('批量转换进度')).not.toBeInTheDocument();

    const pdfBytes = await createSamplePdf(8);
    const pdf = new File([pdfBytes], 'story.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [pdf],
      },
    });

    expect(await screen.findByText('待转换')).toBeInTheDocument();

    const progressSummary = screen.getByLabelText('批量转换进度');
    expect(progressSummary).toBeInTheDocument();
    expect(within(progressSummary).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');

    const taskCard = screen.getByRole('heading', { name: 'story.pdf' }).closest('article');
    expect(taskCard).not.toBeNull();
    await user.click(within(taskCard as HTMLElement).getByRole('button', { name: '转换' }));

    await waitFor(() => {
      expect(within(progressSummary).getByRole('status')).toHaveTextContent('正在处理');
    });
    expect(within(progressSummary).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');

    resolveConversion(outputBytes);

    await waitFor(() => {
      expect(within(progressSummary).getByRole('status')).toHaveTextContent('全部转换完成');
    });
    expect(within(progressSummary).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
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
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-18T14:32:05'));
    render(<App />);

    await addAndConvertPdfTask(user);

    await user.click(screen.getByRole('button', { name: '下载 ZIP' }));

    const fallbackLink = await screen.findByRole('link', { name: '如果没有自动下载，请点击这里' });
    expect(fallbackLink).toHaveAttribute('href', 'blob:mock-download');
    expect(fallbackLink).toHaveAttribute('download', 'story-booklet-0618-143205.zip');
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();

    const taskCard = screen.getByRole('heading', { name: 'story.pdf' }).closest('article');
    expect(taskCard).not.toBeNull();

    await user.click(within(taskCard as HTMLElement).getByRole('button', { name: '移除' }));

    expect(screen.queryByRole('heading', { name: 'story.pdf' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '如果没有自动下载，请点击这里' })).not.toBeInTheDocument();
  });

  it('merges imported PDFs in list order and shows a fallback link', async () => {
    const user = userEvent.setup();
    const mergedBytes = await createSamplePdf(3);
    const mergeSpy = vi.spyOn(mergePdfsModule, 'mergePdfs').mockResolvedValue(mergedBytes);
    render(<App />);

    const firstBytes = await createSamplePdf(1);
    const secondBytes = await createSamplePdf(2);
    const firstPdf = new File([firstBytes], 'first.pdf', { type: 'application/pdf' });
    const secondPdf = new File([secondBytes], 'second.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [firstPdf, secondPdf],
      },
    });

    expect(await screen.findByRole('heading', { name: 'first.pdf' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'second.pdf' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '合并 PDF' }));

    await waitFor(() => {
      expect(mergeSpy).toHaveBeenCalledTimes(1);
    });
    const [mergeInputs] = mergeSpy.mock.calls[0];
    expect(mergeInputs).toHaveLength(2);
    expect(new Uint8Array(mergeInputs[0])).toEqual(firstBytes);
    expect(new Uint8Array(mergeInputs[1])).toEqual(secondBytes);

    const fallbackLink = await screen.findByRole('link', { name: '如果没有自动下载，请点击这里' });
    expect(fallbackLink).toHaveAttribute('href', 'blob:mock-download');
    expect(fallbackLink).toHaveAttribute('download', '1-2.pdf');
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it('merges only the selected list-number range and names the output after the range', async () => {
    const user = userEvent.setup();
    const mergedBytes = await createSamplePdf(2);
    const mergeSpy = vi.spyOn(mergePdfsModule, 'mergePdfs').mockResolvedValue(mergedBytes);
    render(<App />);

    const firstBytes = await createSamplePdf(1);
    const secondBytes = await createSamplePdf(2);
    const thirdBytes = await createSamplePdf(3);
    const firstPdf = new File([firstBytes], 'first.pdf', { type: 'application/pdf' });
    const secondPdf = new File([secondBytes], 'second.pdf', { type: 'application/pdf' });
    const thirdPdf = new File([thirdBytes], 'third.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [firstPdf, secondPdf, thirdPdf],
      },
    });

    expect(await screen.findByRole('heading', { name: 'third.pdf' })).toBeInTheDocument();

    await user.clear(screen.getByLabelText('起始序号'));
    await user.type(screen.getByLabelText('起始序号'), '2');
    await user.clear(screen.getByLabelText('结束序号'));
    await user.type(screen.getByLabelText('结束序号'), '3');
    await user.click(screen.getByRole('button', { name: '合并 PDF' }));

    await waitFor(() => {
      expect(mergeSpy).toHaveBeenCalledTimes(1);
    });
    const [mergeInputs] = mergeSpy.mock.calls[0];
    expect(mergeInputs).toHaveLength(2);
    expect(new Uint8Array(mergeInputs[0])).toEqual(secondBytes);
    expect(new Uint8Array(mergeInputs[1])).toEqual(thirdBytes);

    const fallbackLink = await screen.findByRole('link', { name: '如果没有自动下载，请点击这里' });
    expect(fallbackLink).toHaveAttribute('download', '2-3.pdf');
  });

  it('shows a readable error when the merge range exceeds the current list', async () => {
    const user = userEvent.setup();
    const mergeSpy = vi.spyOn(mergePdfsModule, 'mergePdfs');
    render(<App />);

    const firstBytes = await createSamplePdf(1);
    const secondBytes = await createSamplePdf(2);
    const firstPdf = new File([firstBytes], 'first.pdf', { type: 'application/pdf' });
    const secondPdf = new File([secondBytes], 'second.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [firstPdf, secondPdf],
      },
    });

    expect(await screen.findByRole('heading', { name: 'second.pdf' })).toBeInTheDocument();

    await user.clear(screen.getByLabelText('结束序号'));
    await user.type(screen.getByLabelText('结束序号'), '3');
    await user.click(screen.getByRole('button', { name: '合并 PDF' }));

    expect(await screen.findByText('结束序号不能超过当前文件数量。')).toBeInTheDocument();
    expect(mergeSpy).not.toHaveBeenCalled();
  });

  it('merges completed converted PDFs in task order and shows a fallback link', async () => {
    const user = userEvent.setup();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-07-06T10:11:12'));
    const firstOutputBytes = await createSamplePdf(4);
    const secondOutputBytes = await createSamplePdf(6);
    const mergedBytes = await createSamplePdf(10);
    vi.spyOn(createBookletPdfModule, 'createBookletPdf')
      .mockResolvedValueOnce(firstOutputBytes)
      .mockResolvedValueOnce(secondOutputBytes);
    const mergeSpy = vi.spyOn(mergePdfsModule, 'mergePdfs').mockResolvedValue(mergedBytes);
    render(<App />);

    const firstInputBytes = await createSamplePdf(1);
    const secondInputBytes = await createSamplePdf(2);
    const firstPdf = new File([firstInputBytes], 'first.pdf', { type: 'application/pdf' });
    const secondPdf = new File([secondInputBytes], 'second.pdf', { type: 'application/pdf' });

    fireEvent.drop(screen.getByLabelText('PDF 文件拖放区'), {
      dataTransfer: {
        files: [firstPdf, secondPdf],
      },
    });

    expect(await screen.findByRole('heading', { name: 'first.pdf' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'second.pdf' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '全部转换' }));

    await waitFor(() => {
      expect(screen.getAllByText('已完成')).toHaveLength(2);
    });

    await user.click(screen.getByRole('button', { name: '合并转换结果' }));

    await waitFor(() => {
      expect(mergeSpy).toHaveBeenCalledTimes(1);
    });
    const [mergeInputs] = mergeSpy.mock.calls[0];
    expect(mergeInputs).toHaveLength(2);
    expect(new Uint8Array(mergeInputs[0])).toEqual(firstOutputBytes);
    expect(new Uint8Array(mergeInputs[1])).toEqual(secondOutputBytes);

    const fallbackLink = await screen.findByRole('link', { name: '如果没有自动下载，请点击这里' });
    expect(fallbackLink).toHaveAttribute('href', 'blob:mock-download');
    expect(fallbackLink).toHaveAttribute('download', 'first等2个-merged-0706-101112.pdf');
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it('downloads a completed PDF without rebuilding the output blob', async () => {
    const user = userEvent.setup();
    const outputBytes = await createSamplePdf(8);
    vi.spyOn(createBookletPdfModule, 'createBookletPdf').mockResolvedValue(outputBytes);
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

    expect(await screen.findByText('已完成')).toBeInTheDocument();

    const OriginalBlob = Blob;
    const blobSpy = vi.fn(function BlobMock(blobParts?: BlobPart[], options?: BlobPropertyBag) {
      return new OriginalBlob(blobParts, options);
    });
    vi.stubGlobal('Blob', blobSpy as unknown as typeof Blob);

    await user.click(within(taskCard as HTMLElement).getByRole('button', { name: '下载' }));

    expect(blobSpy).not.toHaveBeenCalled();
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it('keeps a completed PDF download URL alive until the task is removed', async () => {
    const user = userEvent.setup();
    render(<App />);

    await addAndConvertPdfTask(user);

    const revokeSpy = vi.mocked(URL.revokeObjectURL);
    const taskCard = screen.getByRole('heading', { name: 'story.pdf' }).closest('article');
    expect(taskCard).not.toBeNull();

    await user.click(within(taskCard as HTMLElement).getByRole('button', { name: '下载' }));

    expect(revokeSpy).not.toHaveBeenCalledWith('blob:mock-download');

    await user.click(within(taskCard as HTMLElement).getByRole('button', { name: '移除' }));

    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-download');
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
