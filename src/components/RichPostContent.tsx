import React, { useState } from 'react';
import { ZoomIn } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import type { PostContentBlock } from '../types/api';

interface RichPostContentProps {
  lang?: Lang;
  blocks: PostContentBlock[];
  fallbackImageUrl?: string | null;
  title?: string;
  onImageClick?: (url: string) => void;
}

/**
 * Renders lightweight editorial text formatting inside a text block:
 * - Lines starting with "## " -> Editorial section subheading
 * - Consecutive lines starting with "> " -> Grouped styled quote / golf tip callout
 * - Lines equal to "---" or "***" -> Subtle divider rule
 * - Blank-line separated paragraphs -> Crisp readable body copy with break-words
 * 100% backwards-compatible with plain-text posts and existing __ocgbBlocks JSON.
 */
const renderFormattedText = (text: string, blockKey: number) => {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let paraBuf: string[] = [];
  let quoteBuf: string[] = [];

  const flushPara = (keySuffix: number) => {
    const joined = paraBuf.join('\n').trim();
    if (joined) {
      elements.push(
        <p
          key={`p-${blockKey}-${keySuffix}`}
          className="whitespace-pre-line break-words text-[15.5px] sm:text-[16.5px] leading-[1.85] text-[#1e334a]"
        >
          {joined}
        </p>,
      );
    }
    paraBuf = [];
  };

  const flushQuote = (keySuffix: number) => {
    const joined = quoteBuf.join('\n').trim();
    if (joined) {
      elements.push(
        <blockquote
          key={`q-${blockKey}-${keySuffix}`}
          className="my-2 pl-4 pr-4 py-3.5 border-l-4 border-[#9b1c22] bg-[#f7f2e7] rounded-r-xl text-[15px] sm:text-[16px] font-medium text-[#1b334d] leading-relaxed whitespace-pre-line break-words"
        >
          {joined}
        </blockquote>,
      );
    }
    quoteBuf = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (trimmed === '---' || trimmed === '***') {
      flushPara(idx);
      flushQuote(idx);
      elements.push(
        <hr
          key={`hr-${blockKey}-${idx}`}
          className="my-6 border-0 h-px bg-gradient-to-r from-transparent via-[#d8ceb9] to-transparent"
        />,
      );
      return;
    }
    if (trimmed === '##' || trimmed === '>') {
      // Ignore bare formatting tokens left empty by user
      return;
    }
    if (trimmed.startsWith('## ')) {
      flushPara(idx);
      flushQuote(idx);
      const heading = trimmed.slice(3).trim();
      if (heading) {
        elements.push(
          <h3
            key={`h-${blockKey}-${idx}`}
            className="pt-3 pb-1 text-lg sm:text-[21px] font-extrabold text-[#0e2847] tracking-tight leading-snug break-words"
          >
            {heading}
          </h3>,
        );
      }
      return;
    }
    if (trimmed.startsWith('> ')) {
      flushPara(idx);
      quoteBuf.push(trimmed.slice(2));
      return;
    }
    if (trimmed === '') {
      flushPara(idx);
      flushQuote(idx);
      return;
    }
    flushQuote(idx);
    paraBuf.push(rawLine);
  });

  flushPara(lines.length);
  flushQuote(lines.length);
  return elements;
};

export const RichPostContent: React.FC<RichPostContentProps> = ({
  lang = 'kr',
  blocks,
  fallbackImageUrl,
  title = '',
  onImageClick,
}) => {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const hasInlineImages = blocks.some((b) => b.type === 'image');

  const markFailed = (url: string) => {
    setFailedUrls((prev) => ({ ...prev, [url]: true }));
  };

  const renderImageStage = (url: string, altText: string, maxHClass: string) => {
    const inner = (
      <>
        <img
          src={url}
          alt={altText}
          loading="lazy"
          onError={() => markFailed(url)}
          className={`w-full ${maxHClass} object-contain transition-transform duration-300 ${
            onImageClick ? 'group-hover:scale-[1.01]' : ''
          }`}
        />
        {onImageClick && (
          <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 text-white text-xs font-bold backdrop-blur-xs">
            <ZoomIn className="w-3.5 h-3.5" />
            <span>{lang === 'kr' ? '원본 보기' : 'Original'}</span>
          </span>
        )}
      </>
    );

    if (onImageClick) {
      return (
        <button
          type="button"
          onClick={() => onImageClick(url)}
          className="group relative w-full rounded-2xl overflow-hidden border border-[#e5decb] bg-[#f4efe4] flex items-center justify-center shadow-xs cursor-zoom-in"
        >
          {inner}
        </button>
      );
    }

    return (
      <div className="relative w-full rounded-2xl overflow-hidden border border-[#e5decb] bg-[#f4efe4] flex items-center justify-center shadow-xs">
        {inner}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {fallbackImageUrl && !hasInlineImages && !failedUrls[fallbackImageUrl] && (
        <figure className="my-2">
          {renderImageStage(fallbackImageUrl, title, 'max-h-[520px]')}
        </figure>
      )}

      {blocks.map((blk, idx) =>
        blk.type === 'text' ? (
          <div key={`tb-${idx}`} className="space-y-4">
            {renderFormattedText(blk.text, idx)}
          </div>
        ) : failedUrls[blk.url] ? null : (
          <figure key={`ib-${idx}`} className="my-4">
            {renderImageStage(blk.url, blk.caption || title, 'max-h-[600px]')}
            {blk.caption && (
              <figcaption className="mt-2.5 text-center text-xs sm:text-[13px] font-medium text-[#5a6d82]">
                {blk.caption}
              </figcaption>
            )}
          </figure>
        ),
      )}
    </div>
  );
};
