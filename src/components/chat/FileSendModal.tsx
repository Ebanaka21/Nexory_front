import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface PendingFile {
  file: File;
  preview?: string;
}

interface FileSendModalProps {
  files: PendingFile[];
  onSend: (text: string, files: PendingFile[]) => void;
  onClose: () => void;
  onAddMore: () => void;
  onRemove: (index: number) => void;
  uploading?: boolean;
  uploadProgress?: {
    percent: number;
    current: number;
    total: number;
    fileName: string;
  } | null;
  recipientName?: string;
}

function getFileIcon(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (['pdf'].includes(ext)) return 'bxs-file-pdf';
  if (['doc', 'docx'].includes(ext)) return 'bxs-file-doc';
  if (['xls', 'xlsx'].includes(ext)) return 'bxs-spreadsheet';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'bxs-file-archive';
  if (['ppt', 'pptx'].includes(ext)) return 'bxs-file-doc';
  if (['txt', 'md', 'json', 'csv'].includes(ext)) return 'bxs-file-txt';
  if (['mp3', 'wav', 'ogg', 'aac', 'flac'].includes(ext)) return 'bxs-music';
  return 'bx-file';
}

function getFileColor(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (['pdf'].includes(ext)) return '#f23f43';
  if (['doc', 'docx'].includes(ext)) return '#3b82f6';
  if (['xls', 'xlsx'].includes(ext)) return '#22c55e';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '#f59e0b';
  if (['mp3', 'wav', 'ogg', 'aac', 'flac'].includes(ext)) return '#a855f7';
  return '#5865f2';
}

export default function FileSendModal({ files, onSend, onClose, onAddMore, onRemove, uploading, uploadProgress, recipientName }: FileSendModalProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [activePreview, setActivePreview] = useState(0);

  useEffect(() => {
    inputRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    if (activePreview >= files.length && files.length > 0) {
      setActivePreview(files.length - 1);
    }
  }, [files.length, activePreview]);

  if (files.length === 0) return null;

  const activeFile = files[activePreview];
  const isImage = activeFile?.file.type.startsWith('image/');
  const isVideo = activeFile?.file.type.startsWith('video/');

  const handleSend = () => {
    if (uploading) return;
    onSend(text, files);
  };

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Count media vs files
  const imageCount = files.filter(f => f.file.type.startsWith('image/')).length;
  const videoCount = files.filter(f => f.file.type.startsWith('video/')).length;
  const fileCount = files.length - imageCount - videoCount;

  const getTitle = () => {
    if (files.length === 1) {
      if (isImage) return 'Отправить фото';
      if (isVideo) return 'Отправить видео';
      return 'Отправить файл';
    }
    const parts: string[] = [];
    if (imageCount > 0) parts.push(`${imageCount} фото`);
    if (videoCount > 0) parts.push(`${videoCount} видео`);
    if (fileCount > 0) parts.push(`${fileCount} файл.`);
    return `Отправить ${parts.join(', ')}`;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] bg-black/80 backdrop-blur-md flex items-center justify-center animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#111113]/95 backdrop-blur-2xl border border-white/[0.08] rounded-[24px] shadow-2xl shadow-black/60 w-full max-w-[520px] mx-4 overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-4 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4">
          <div>
            <h3 className="text-white font-semibold text-[15px]">{getTitle()}</h3>
            {recipientName && (
              <p className="text-[12px] text-[#949ba4] mt-0.5">
                <i className="bx bx-send text-[10px] mr-1" />
                {recipientName}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#949ba4] hover:text-white transition-colors"
          >
            <i className="bx bx-x text-2xl" />
          </button>
        </div>

        {/* Divider */}
        <div className="h-px bg-white/[0.06] mx-4" />

        {/* Main preview area */}
        <div className="p-4">
          <div className="rounded-[16px] overflow-hidden relative bg-black/40 border border-white/[0.04]">
            {isImage && activeFile?.preview ? (
              <div className="flex items-center justify-center min-h-[200px] max-h-[400px]">
                <img
                  src={activeFile.preview}
                  alt=""
                  className="max-w-full max-h-[400px] object-contain"
                />
              </div>
            ) : isVideo ? (
              <div className="flex items-center justify-center min-h-[200px] max-h-[400px] bg-black">
                <video
                  src={activeFile?.preview || URL.createObjectURL(activeFile.file)}
                  controls
                  className="max-w-full max-h-[400px]"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 py-12 px-6">
                <div
                  className="w-20 h-20 rounded-[22px] flex items-center justify-center"
                  style={{ backgroundColor: `${getFileColor(activeFile?.file.name || '')}15` }}
                >
                  <i
                    className={`bx ${getFileIcon(activeFile?.file.name || '')} text-4xl`}
                    style={{ color: getFileColor(activeFile?.file.name || '') }}
                  />
                </div>
                <div className="text-center max-w-[320px]">
                  <p className="text-white font-medium text-sm truncate">{activeFile?.file.name}</p>
                  <p className="text-[12px] text-[#6d6f78] mt-1">
                    {activeFile?.file.name.split('.').pop()?.toUpperCase()} — {formatSize(activeFile?.file.size || 0)}
                  </p>
                </div>
              </div>
            )}

            {/* Remove button on preview */}
            <button
              onClick={() => files.length > 1 ? onRemove(activePreview) : onClose()}
              className="absolute top-3 right-3 w-8 h-8 rounded-xl bg-black/60 hover:bg-[#f23f43] backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white transition-all"
              title={files.length > 1 ? 'Убрать' : 'Отмена'}
            >
              <i className={`bx ${files.length > 1 ? 'bx-trash' : 'bx-x'} text-base`} />
            </button>

            {/* File info overlay for media */}
            {(isImage || isVideo) && (
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-4 py-3 pointer-events-none">
                <p className="text-white/90 text-[12px] font-medium truncate">{activeFile?.file.name}</p>
                <p className="text-white/50 text-[11px]">{formatSize(activeFile?.file.size || 0)}</p>
              </div>
            )}
          </div>

          {/* Thumbnails strip */}
          {files.length > 1 && (
            <div className="flex gap-2 mt-3 overflow-x-auto custom-scrollbar pb-1 px-0.5">
              {files.map((f, i) => {
                const isThumbImage = f.file.type.startsWith('image/');
                const isThumbVideo = f.file.type.startsWith('video/');
                return (
                  <button
                    key={i}
                    onClick={() => setActivePreview(i)}
                    className={`shrink-0 w-[56px] h-[56px] rounded-[14px] overflow-hidden border-2 transition-all duration-200 ${
                      i === activePreview
                        ? 'border-[#5865f2] shadow-lg shadow-[#5865f2]/25 scale-105'
                        : 'border-white/[0.06] hover:border-white/20'
                    }`}
                  >
                    {f.preview && (isThumbImage || isThumbVideo) ? (
                      <img src={f.preview} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div
                        className="w-full h-full flex flex-col items-center justify-center gap-0.5"
                        style={{ backgroundColor: `${getFileColor(f.file.name)}08` }}
                      >
                        <i
                          className={`bx ${getFileIcon(f.file.name)} text-base`}
                          style={{ color: getFileColor(f.file.name) }}
                        />
                        <span className="text-[7px] text-[#6d6f78] uppercase font-medium">
                          {f.file.name.split('.').pop()}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
              {/* Add more button */}
              <button
                onClick={onAddMore}
                className="shrink-0 w-[56px] h-[56px] rounded-[14px] border-2 border-dashed border-white/[0.08] hover:border-[#5865f2]/40 hover:bg-[#5865f2]/5 flex items-center justify-center transition-all"
              >
                <i className="bx bx-plus text-lg text-[#6d6f78]" />
              </button>
            </div>
          )}
        </div>

        {/* Caption input + send */}
        <div className="px-4 pb-4">
          {uploading && uploadProgress && (
            <div className="mb-3 rounded-[14px] border border-white/[0.08] bg-white/[0.03] p-3">
              <div className="flex items-center justify-between text-[11px] text-[#b9bbbe] mb-1.5">
                <span className="truncate max-w-[70%]">Загрузка: {uploadProgress.fileName}</span>
                <span>{uploadProgress.current}/{uploadProgress.total} • {uploadProgress.percent}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-[#5865f2] transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(0, uploadProgress.percent))}%` }}
                />
              </div>
            </div>
          )}
          <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.06] rounded-[16px] px-4 py-2">
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder="Добавить подпись..."
              disabled={uploading}
              className="flex-1 bg-transparent text-white placeholder-[#4a4b50] outline-none text-sm font-medium"
            />
            <button
              onClick={handleSend}
              disabled={uploading}
              className="w-10 h-10 rounded-[14px] bg-[#5865f2] hover:bg-[#4752c4] disabled:opacity-50 flex items-center justify-center text-white transition-all shadow-lg shadow-[#5865f2]/20 shrink-0"
            >
              {uploading ? (
                <i className="bx bx-loader-alt bx-spin text-xl" />
              ) : (
                <i className="bx bxs-send text-xl ml-0.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
