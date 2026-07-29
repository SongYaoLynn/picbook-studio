import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { FolderOpen, Upload } from 'lucide-react';

interface FileDropZoneProps {
  onFilesSelected: (files: File[]) => void;
}

export function FileDropZone({ onFilesSelected }: FileDropZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const directoryInputProps = {
    directory: '',
    webkitdirectory: '',
  };

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) {
      return;
    }

    onFilesSelected(Array.from(files));
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    handleFiles(event.target.files);
    event.target.value = '';
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  }

  return (
    <div
      className={`file-drop-zone${isDragging ? ' is-dragging' : ''}`}
      role="region"
      aria-label="PDF 文件拖放区"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <Upload aria-hidden="true" size={28} strokeWidth={1.8} />
      <div className="file-drop-zone__copy">
        <strong>拖入 PDF 文件</strong>
        <span>支持一次选择多个 PDF 或包含子文件夹的目录，本地读取与转换。</span>
      </div>
      <div className="file-drop-zone__actions">
        <button type="button" className="button button--primary" onClick={() => fileInputRef.current?.click()}>
          <Upload aria-hidden="true" size={16} />
          选择 PDF
        </button>
        <button type="button" className="button" onClick={() => folderInputRef.current?.click()}>
          <FolderOpen aria-hidden="true" size={16} />
          选择文件夹
        </button>
      </div>
      <input
        ref={fileInputRef}
        aria-label="选择 PDF 文件"
        className="visually-hidden"
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={handleInputChange}
      />
      <input
        {...directoryInputProps}
        ref={folderInputRef}
        aria-label="选择包含 PDF 的文件夹"
        className="visually-hidden"
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={handleInputChange}
      />
    </div>
  );
}
