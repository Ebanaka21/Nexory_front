import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface ImageLightboxProps {
  src: string;
  allImages: string[];
  onClose: () => void;
}

export default function ImageLightbox({ src, allImages, onClose }: ImageLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(() => {
    const idx = allImages.indexOf(src);
    return idx >= 0 ? idx : 0;
  });
  const currentSrc = allImages[currentIndex] || src;
  const hasMultiple = allImages.length > 1;

  const goNext = useCallback(() => {
    if (currentIndex < allImages.length - 1) setCurrentIndex(i => i + 1);
  }, [currentIndex, allImages.length]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) setCurrentIndex(i => i - 1);
  }, [currentIndex]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose, goNext, goPrev]);

  const handleDownload = () => {
    // Use /download endpoint so the server sets Content-Disposition: attachment
    let downloadUrl = currentSrc;
    if (/\/files\/\d+$/.test(currentSrc)) {
      downloadUrl = `${currentSrc}/download`;
    }
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = '';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-sm flex items-center justify-center animate-in fade-in duration-200"
      onClick={onClose}
    >
      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 h-14 flex items-center justify-between px-5 z-10">
        <div className="text-sm text-[#949ba4]">
          {hasMultiple && `${currentIndex + 1} / ${allImages.length}`}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); handleDownload(); }}
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#dbdee1] hover:text-white transition-colors"
            title="Скачать"
          >
            <i className="bx bx-download text-xl" />
          </button>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-[#dbdee1] hover:text-white transition-colors"
          >
            <i className="bx bx-x text-2xl" />
          </button>
        </div>
      </div>

      {/* Image */}
      <img
        src={currentSrc}
        alt=""
        className="max-w-[90vw] max-h-[85vh] object-contain rounded-lg shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      />

      {/* Prev / Next */}
      {hasMultiple && currentIndex > 0 && (
        <button
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors"
        >
          <i className="bx bx-chevron-left text-3xl" />
        </button>
      )}
      {hasMultiple && currentIndex < allImages.length - 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors"
        >
          <i className="bx bx-chevron-right text-3xl" />
        </button>
      )}
    </div>,
    document.body
  );
}
