import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { Upload } from 'lucide-react';

interface FileDropZoneProps {
  onFilesSelected: (files: File[]) => void;
}

export function FileDropZone({ onFilesSelected }: FileDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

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
        <span>支持一次选择多个 PDF，本地读取与转换。</span>
      </div>
      <button type="button" className="button button--primary" onClick={() => inputRef.current?.click()}>
        <Upload aria-hidden="true" size={16} />
        选择 PDF
      </button>
      <input
        ref={inputRef}
        aria-label="选择 PDF 文件"
        className="visually-hidden"
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={handleInputChange}
      />
    </div>
  );
}
