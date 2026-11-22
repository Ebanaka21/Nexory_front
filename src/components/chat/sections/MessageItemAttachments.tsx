import type { AttachmentInfo } from '../messageItem.helpers';
import {
  getFileIcon,
  getFileName,
  getFileType,
  resolveDownloadSrc,
  resolveSrc,
} from '../messageItem.helpers';

interface MessageItemAttachmentsProps {
  images: AttachmentInfo[];
  nonImageAttachments: AttachmentInfo[];
  messageText?: string;
  isOwn: boolean;
  showText: boolean;
  allImageSrcs: string[];
  onImageClick?: (src: string, allImages: string[]) => void;
}

export function MessageItemAttachments({
  images,
  nonImageAttachments,
  messageText,
  isOwn,
  showText,
  allImageSrcs,
  onImageClick,
}: MessageItemAttachmentsProps) {
  const renderAttachment = (info: AttachmentInfo, index: number) => {
    const src = resolveSrc(info.url);
    const type = getFileType(info, messageText);

    if (type === 'image') {
      return (
        <div
          key={index}
          className="cursor-pointer overflow-hidden rounded-xl"
          onClick={(event) => {
            event.stopPropagation();
            onImageClick?.(src, allImageSrcs);
          }}
        >
          <img
            src={src}
            alt=""
            className="max-w-[320px] max-h-[320px] min-w-[120px] min-h-[80px] rounded-xl object-cover hover:brightness-90 transition"
            loading="lazy"
          />
        </div>
      );
    }

    if (type === 'video') {
      return (
        <div key={index} className="rounded-xl overflow-hidden max-w-[360px]">
          <video
            src={src}
            controls
            preload="metadata"
            className="max-w-full max-h-[320px] rounded-xl bg-black"
          />
        </div>
      );
    }

    if (type === 'audio') {
      return (
        <div key={index} className={`rounded-xl px-3 py-2 ${isOwn ? 'bg-white/10' : 'bg-white/5'}`}>
          <audio src={src} controls preload="metadata" className="w-full max-w-[280px] h-8" />
        </div>
      );
    }

    const fileName = getFileName(info, messageText);
    const ext = (info.name || info.url).split('.').pop()?.toLowerCase() || '';
    const icon = getFileIcon(info.name || info.url);
    const downloadUrl = resolveDownloadSrc(info.url);

    return (
      <a
        key={index}
        href={downloadUrl}
        download={fileName}
        onClick={(event) => event.stopPropagation()}
        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 min-w-[200px] max-w-[320px] transition ${isOwn ? 'bg-white/10 hover:bg-white/20' : 'bg-white/5 hover:bg-white/10'}`}
      >
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isOwn ? 'bg-white/15' : 'bg-[#5865f2]/15'}`}>
          <i className={`bx ${icon} text-xl ${isOwn ? 'text-white' : 'text-[#5865f2]'}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{fileName}</p>
          <p className={`text-[11px] ${isOwn ? 'text-white/50' : 'text-[#949ba4]'}`}>{ext.toUpperCase()}</p>
        </div>
        <i className={`bx bx-download text-lg shrink-0 ${isOwn ? 'text-white/60' : 'text-[#949ba4]'}`} />
      </a>
    );
  };

  const renderImageGrid = () => {
    if (images.length === 1) {
      return renderAttachment(images[0], 0);
    }

    return (
      <div className="grid grid-cols-2 gap-1 max-w-[320px] rounded-xl overflow-hidden">
        {images.map((info, index) => {
          const src = resolveSrc(info.url);
          return (
            <div
              key={index}
              className={`cursor-pointer overflow-hidden ${images.length === 3 && index === 0 ? 'row-span-2' : ''}`}
              onClick={(event) => {
                event.stopPropagation();
                onImageClick?.(src, allImageSrcs);
              }}
            >
              <img
                src={src}
                alt=""
                className={`w-full object-cover hover:brightness-90 transition ${images.length === 2 ? 'h-[200px]' : images.length === 3 && index === 0 ? 'h-full min-h-[200px]' : 'h-[100px]'}`}
                loading="lazy"
              />
            </div>
          );
        })}
      </div>
    );
  };

  if (!images.length && !nonImageAttachments.length) {
    return null;
  }

  return (
    <>
      {images.length > 0 && (
        <div className={`${showText || nonImageAttachments.length > 0 ? 'mb-2' : ''}`}>
          {renderImageGrid()}
        </div>
      )}

      {nonImageAttachments.length > 0 && (
        <div className={`space-y-1.5 ${showText ? 'mb-2' : ''} ${images.length > 0 && !showText ? 'mt-1' : ''}`}>
          {nonImageAttachments.map((attachment, index) => renderAttachment(attachment, index))}
        </div>
      )}
    </>
  );
}
