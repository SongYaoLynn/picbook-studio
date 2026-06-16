import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the tool surface as the first screen', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: '绘本小册子转换器' })).toBeInTheDocument();
    expect(screen.getByText('选择 PDF')).toBeInTheDocument();
    expect(screen.getByLabelText('补白模式')).toHaveValue('auto');
    expect(screen.getByLabelText('缩放模式')).toHaveValue('fit');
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
});
