import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ClipboardPaste,
  ExternalLink,
  Eye,
  Film,
  Heading2,
  ImagePlus,
  Link2,
  Loader2,
  Minus,
  PenLine,
  PlayCircle,
  Plus,
  Quote,
  Send,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import {
  api,
  isDirectVideoFile,
  parseRichPostBlocks,
  serializeRichPostBlocks,
  type BoardPost,
  type Member,
  type PostContentBlock,
} from '../types/api';
import {
  dataUrlToImageFile,
  parseBandPasteText,
  parseEmbeddableVideo,
  parseRichClipboardHtml,
  type ClipboardRichBlock,
} from '../utils/bandShare';
import { RichPostContent } from './RichPostContent';

export type ClubPostCategoryKey = 'club_news' | 'round_review' | 'tip' | 'gear_witb' | 'free';

interface ClubPostComposerProps {
  lang: Lang;
  open: boolean;
  currentUser: Member | null;
  editingPost: BoardPost | null;
  initialCategory?: ClubPostCategoryKey;
  startWithBandImport?: boolean;
  onClose: () => void;
  onSaved: (mode: 'create' | 'edit') => Promise<void>;
}

type EditorBlock =
  | { id: string; type: 'text'; text: string }
  | {
      id: string;
      type: 'image';
      file?: File;
      existingUrl?: string;
      previewUrl: string;
      caption: string;
    }
  | {
      id: string;
      type: 'video';
      file?: File;
      existingUrl?: string;
      previewUrl: string;
      caption: string;
    }
  | {
      id: string;
      type: 'band_link';
      url: string;
      label: string;
    };

const makeBlockId = () => `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i;
const isImageFile = (f: File) => f.type.startsWith('image/') || IMAGE_EXT_RE.test(f.name);

const CATEGORY_OPTIONS: {
  id: ClubPostCategoryKey;
  kr: string;
  en: string;
  accent: string;
  activeCls: string;
}[] = [
  {
    id: 'round_review',
    kr: '라운드 후기',
    en: 'Round Review',
    accent: '⛳',
    activeCls: 'bg-[#123c73] text-white border-[#123c73] shadow-xs',
  },
  {
    id: 'tip',
    kr: '골프 팁',
    en: 'Golf Tip',
    accent: '💡',
    activeCls: 'bg-[#1b6b4a] text-white border-[#1b6b4a] shadow-xs',
  },
  {
    id: 'club_news',
    kr: '동호회 뉴스 · 공지',
    en: 'Club News',
    accent: '📢',
    activeCls: 'bg-[#9b1c22] text-white border-[#9b1c22] shadow-xs',
  },
  {
    id: 'gear_witb',
    kr: '장비 · WITB',
    en: 'Gear & WITB',
    accent: '🏌️',
    activeCls: 'bg-[#7a4b1d] text-white border-[#7a4b1d] shadow-xs',
  },
  {
    id: 'free',
    kr: '자유 수다',
    en: 'Free Talk',
    accent: '💬',
    activeCls: 'bg-[#0e2847] text-white border-[#0e2847] shadow-xs',
  },
];

const AutoGrowTextarea: React.FC<{
  value: string;
  onChange: (val: string) => void;
  onFocus: () => void;
  onPasteMedia: (files: File[]) => void;
  onPasteRichHtml?: (html: string, plainText: string) => boolean;
  placeholder: string;
  minHeightPx?: number;
  className?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
}> = ({
  value,
  onChange,
  onFocus,
  onPasteMedia,
  onPasteRichHtml,
  placeholder,
  minHeightPx = 140,
  className,
  onKeyDown,
  textareaRef,
}) => {
  const localRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(minHeightPx, el.scrollHeight)}px`;
  }, [value, minHeightPx]);

  return (
    <textarea
      ref={(el) => {
        localRef.current = el;
        textareaRef?.(el);
      }}
      rows={1}
      value={value}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      onChange={(e) => onChange(e.target.value)}
      onPaste={(e) => {
        const html = e.clipboardData?.getData('text/html') ?? '';
        const plain = e.clipboardData?.getData('text/plain') ?? '';
        if (
          onPasteRichHtml &&
          html &&
          /(?:<img\b|<video\b|<iframe\b|background-image\s*:)/i.test(html)
        ) {
          const handled = onPasteRichHtml(html, plain);
          if (handled) {
            e.preventDefault();
            return;
          }
        }
        const items = Array.from(e.clipboardData?.items ?? []);
        const mediaFiles = items
          .filter(
            (item) =>
              item.kind === 'file' &&
              (item.type.startsWith('image/') || item.type.startsWith('video/')),
          )
          .map((item) => item.getAsFile())
          .filter((f): f is File => Boolean(f));
        if (mediaFiles.length > 0) {
          e.preventDefault();
          onPasteMedia(mediaFiles);
        }
      }}
      placeholder={placeholder}
      style={{ minHeight: `${minHeightPx}px` }}
      className={
        className ??
        'w-full resize-none bg-transparent text-[16px] sm:text-[17px] leading-[1.85] text-[#142840] placeholder:text-[#98a6b5] focus:outline-none overflow-hidden'
      }
    />
  );
};

function hydrateEditorBlocks(content: string): EditorBlock[] {
  const parsed = parseRichPostBlocks(content);
  if (parsed.length === 0) return [{ id: makeBlockId(), type: 'text', text: '' }];
  const out: EditorBlock[] = [];
  for (const b of parsed) {
    if (b.type === 'text') {
      const prev = out[out.length - 1];
      if (prev && prev.type === 'text') {
        prev.text = `${prev.text}\n\n${b.text}`;
      } else {
        out.push({ id: makeBlockId(), type: 'text', text: b.text });
      }
    } else if (b.type === 'image') {
      out.push({
        id: makeBlockId(),
        type: 'image',
        existingUrl: b.url,
        previewUrl: b.url,
        caption: b.caption ?? '',
      });
    } else if (b.type === 'video') {
      out.push({
        id: makeBlockId(),
        type: 'video',
        existingUrl: b.url,
        previewUrl: b.url,
        caption: b.caption ?? '',
      });
    } else if (b.type === 'band_link') {
      out.push({
        id: makeBlockId(),
        type: 'band_link',
        url: b.url,
        label: b.label ?? '',
      });
    }
  }
  return out;
}

export const ClubPostComposer: React.FC<ClubPostComposerProps> = ({
  lang,
  open,
  currentUser,
  editingPost,
  initialCategory = 'round_review',
  startWithBandImport = false,
  onClose,
  onSaved,
}) => {
  const [category, setCategory] = useState<ClubPostCategoryKey>(initialCategory);
  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState<EditorBlock[]>([{ id: makeBlockId(), type: 'text', text: '' }]);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [publishing, setPublishing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Video URL quick-insert modal
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoCaptionInput, setVideoCaptionInput] = useState('');

  // Easy BAND Import modal
  const [bandImportOpen, setBandImportOpen] = useState(false);
  const [bandRawText, setBandRawText] = useState('');
  const [bandSourceUrl, setBandSourceUrl] = useState('');
  const [bandExtraVideoUrl, setBandExtraVideoUrl] = useState('');
  const [bandAttachedFiles, setBandAttachedFiles] = useState<File[]>([]);
  const [bandRichBlocks, setBandRichBlocks] = useState<ClipboardRichBlock[]>([]);
  const [bandExtractedImages, setBandExtractedImages] = useState<string[]>([]);
  const [bandExtractedVideos, setBandExtractedVideos] = useState<string[]>([]);

  const textareaMapRef = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const toolbarPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const toolbarVideoInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const createdUrlsRef = useRef<Set<string>>(new Set());
  const pendingFocusRef = useRef<{ id: string; cursor?: number } | null>(null);

  const revokeAllCreatedUrls = () => {
    createdUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    createdUrlsRef.current.clear();
  };

  const trackObjectUrl = (file: File) => {
    const url = URL.createObjectURL(file);
    createdUrlsRef.current.add(url);
    return url;
  };

  const revokeOneUrl = (url?: string) => {
    if (!url || !createdUrlsRef.current.has(url)) return;
    URL.revokeObjectURL(url);
    createdUrlsRef.current.delete(url);
  };

  useEffect(() => {
    return () => {
      revokeAllCreatedUrls();
    };
  }, []);

  useEffect(() => {
    if (!open) {
      revokeAllCreatedUrls();
      setBandImportOpen(false);
      setVideoModalOpen(false);
      return;
    }
    revokeAllCreatedUrls();
    setMode('write');
    setErrorMsg('');
    setUploadProgress(null);
    setDirty(false);
    setVideoModalOpen(false);
    setVideoUrlInput('');
    setVideoCaptionInput('');
    setBandRawText('');
    setBandSourceUrl('');
    setBandExtraVideoUrl('');
    setBandAttachedFiles([]);
    setBandRichBlocks([]);
    setBandExtractedImages([]);
    setBandExtractedVideos([]);

    if (editingPost) {
      const cat =
        editingPost.category === 'notice'
          ? 'club_news'
          : (CATEGORY_OPTIONS.find((c) => c.id === editingPost.category)?.id ?? 'free');
      setCategory(cat);
      setTitle(editingPost.title);
      const mapped = hydrateEditorBlocks(editingPost.content);
      setBlocks(mapped);
      setFocusedBlockId(mapped[0]?.id ?? null);
      setBandImportOpen(false);
    } else {
      setCategory(initialCategory);
      setTitle('');
      const firstId = makeBlockId();
      setBlocks([{ id: firstId, type: 'text', text: '' }]);
      setFocusedBlockId(firstId);
      setBandImportOpen(startWithBandImport);
    }
  }, [open, editingPost, initialCategory, startWithBandImport]);

  useEffect(() => {
    if (!pendingFocusRef.current || mode !== 'write') return;
    const { id, cursor } = pendingFocusRef.current;
    const el = textareaMapRef.current[id];
    if (el) {
      pendingFocusRef.current = null;
      el.focus();
      if (typeof cursor === 'number') {
        const clamped = Math.min(cursor, el.value.length);
        el.selectionStart = el.selectionEnd = clamped;
      }
    }
  }, [blocks, mode]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const handleRequestClose = () => {
    if (publishing) return;
    if (bandImportOpen) {
      setBandImportOpen(false);
      return;
    }
    if (videoModalOpen) {
      setVideoModalOpen(false);
      return;
    }
    const hasDraft =
      dirty &&
      (title.trim().length > 0 ||
        blocks.some((b) => (b.type === 'text' ? b.text.trim().length > 0 : true)));
    if (hasDraft) {
      const ok = window.confirm(
        lang === 'kr'
          ? '작성 중인 내용이 있습니다. 저장하지 않고 닫으시겠습니까?'
          : 'You have unsaved changes. Discard and close?',
      );
      if (!ok) return;
    }
    onClose();
  };

  const closeRef = useRef(handleRequestClose);
  closeRef.current = handleRequestClose;
  const submitRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !bandImportOpen && !videoModalOpen) {
        e.preventDefault();
        void submitRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, bandImportOpen, videoModalOpen]);

  if (!open) return null;

  const photoCount = blocks.filter((b) => b.type === 'image').length;
  const videoCount = blocks.filter((b) => b.type === 'video').length;
  const charCount = blocks.reduce((acc, b) => acc + (b.type === 'text' ? b.text.trim().length : 0), 0);

  const insertMediaBlocksAfter = (
    afterIndex: number,
    newMediaBlocks: EditorBlock[],
    splitAtCursor = false,
  ) => {
    if (newMediaBlocks.length === 0) return;
    setErrorMsg('');
    setDirty(true);

    const safeIdx = Math.min(Math.max(afterIndex, 0), Math.max(0, blocks.length - 1));
    const targetBlk = blocks[safeIdx];

    if (splitAtCursor && targetBlk && targetBlk.type === 'text') {
      const el = textareaMapRef.current[targetBlk.id];
      const start = el?.selectionStart ?? targetBlk.text.length;
      const end = el?.selectionEnd ?? start;
      const beforeText = targetBlk.text.slice(0, start).replace(/\s+$/, '');
      const afterText = targetBlk.text.slice(end).replace(/^\s+/, '');

      if (beforeText.length > 0 && afterText.length > 0) {
        const afterBlockId = makeBlockId();
        const next = [...blocks];
        next.splice(
          safeIdx,
          1,
          { ...targetBlk, text: beforeText },
          ...newMediaBlocks,
          { id: afterBlockId, type: 'text', text: afterText },
        );
        setBlocks(next);
        setFocusedBlockId(afterBlockId);
        pendingFocusRef.current = { id: afterBlockId, cursor: 0 };
        return;
      }
    }

    const next = [...blocks];
    const nextExisting = blocks[safeIdx + 1];
    if (nextExisting && nextExisting.type === 'text') {
      next.splice(safeIdx + 1, 0, ...newMediaBlocks);
      setBlocks(next);
      setFocusedBlockId(nextExisting.id);
      pendingFocusRef.current = { id: nextExisting.id, cursor: 0 };
    } else {
      const trailingId = makeBlockId();
      next.splice(safeIdx + 1, 0, ...newMediaBlocks, { id: trailingId, type: 'text', text: '' });
      setBlocks(next);
      setFocusedBlockId(trailingId);
      pendingFocusRef.current = { id: trailingId, cursor: 0 };
    }
  };

  const insertMediaFilesAfter = (
    afterIndex: number,
    files: File[],
    splitAtCursor = false,
  ) => {
    const validFiles = files.filter((f) => isImageFile(f) || isDirectVideoFile(f));
    if (validFiles.length === 0) {
      setErrorMsg(
        lang === 'kr'
          ? '이미지(JPG, PNG, WEBP) 또는 동영상(MP4, MOV, WEBM) 파일만 삽입할 수 있습니다.'
          : 'Only image (JPG, PNG, WEBP) or video (MP4, MOV, WEBM) files can be inserted.',
      );
      return;
    }
    const oversizedVideo = validFiles.find(
      (f) => isDirectVideoFile(f) && f.size > 50 * 1024 * 1024,
    );
    if (oversizedVideo) {
      setErrorMsg(
        lang === 'kr'
          ? `"${oversizedVideo.name}" 동영상 용량이 50MB를 초과합니다. 50MB 이하 파일로 올리거나 동영상 링크를 넣어 주세요.`
          : `"${oversizedVideo.name}" exceeds the 50MB limit. Use a smaller video or paste a video link.`,
      );
      return;
    }

    const newBlocks: EditorBlock[] = validFiles.map((file) =>
      isDirectVideoFile(file)
        ? {
            id: makeBlockId(),
            type: 'video',
            file,
            previewUrl: trackObjectUrl(file),
            caption: '',
          }
        : {
            id: makeBlockId(),
            type: 'image',
            file,
            previewUrl: trackObjectUrl(file),
            caption: '',
          },
    );
    insertMediaBlocksAfter(afterIndex, newBlocks, splitAtCursor);
  };

  const getActiveInsertIndex = () => {
    if (focusedBlockId) {
      const idx = blocks.findIndex((b) => b.id === focusedBlockId);
      if (idx >= 0) return idx;
    }
    return Math.max(0, blocks.length - 1);
  };

  const handleToolbarPhotoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    insertMediaFilesAfter(getActiveInsertIndex(), files, true);
  };

  const handleToolbarVideoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setVideoModalOpen(false);
    insertMediaFilesAfter(getActiveInsertIndex(), files, true);
  };

  const handleInsertVideoUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = videoUrlInput.trim();
    if (!clean) return;
    const normalized = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    insertMediaBlocksAfter(
      getActiveInsertIndex(),
      [
        {
          id: makeBlockId(),
          type: 'video',
          existingUrl: normalized,
          previewUrl: normalized,
          caption: videoCaptionInput.trim(),
        },
      ],
      true,
    );
    setVideoUrlInput('');
    setVideoCaptionInput('');
    setVideoModalOpen(false);
  };

  const richBlockToEditorBlock = (blk: ClipboardRichBlock, idx: number): EditorBlock => {
    if (blk.type === 'text') {
      return { id: makeBlockId(), type: 'text', text: blk.text };
    }
    if (blk.type === 'image') {
      if (blk.url.startsWith('data:image/')) {
        const file = dataUrlToImageFile(blk.url, idx);
        if (file) {
          return {
            id: makeBlockId(),
            type: 'image',
            file,
            previewUrl: trackObjectUrl(file),
            caption: '',
          };
        }
      }
      return {
        id: makeBlockId(),
        type: 'image',
        existingUrl: blk.url,
        previewUrl: blk.url,
        caption: '',
      };
    }
    return {
      id: makeBlockId(),
      type: 'video',
      existingUrl: blk.url,
      previewUrl: blk.url,
      caption: '',
    };
  };

  const handlePasteRichHtmlInBody = (blockIndex: number, html: string, plainText: string): boolean => {
    const parsed = parseRichClipboardHtml(html, plainText);
    if (parsed.imageUrls.length === 0 && parsed.videoUrls.length === 0) {
      return false;
    }

    const mappedBlocks: EditorBlock[] = parsed.blocks.map((b, i) => richBlockToEditorBlock(b, i));
    if (parsed.bandUrl) {
      mappedBlocks.push({
        id: makeBlockId(),
        type: 'band_link',
        url: parsed.bandUrl,
        label: lang === 'kr' ? '네이버 BAND 원문 게시글 보기' : 'View Original Post on Naver BAND',
      });
    }
    if (mappedBlocks.length === 0) return false;

    const isFreshBlank =
      blocks.length === 1 && blocks[0].type === 'text' && blocks[0].text.trim() === '';
    if (isFreshBlank) {
      if (!title.trim() && parsed.title) {
        setTitle(parsed.title);
      }
      const next = [...mappedBlocks];
      if (next[next.length - 1].type !== 'text') {
        next.push({ id: makeBlockId(), type: 'text', text: '' });
      }
      setBlocks(next);
      setFocusedBlockId(next[next.length - 1].id);
      setDirty(true);
      setErrorMsg('');
      return true;
    }

    if (!title.trim() && parsed.title) {
      setTitle(parsed.title);
    }
    insertMediaBlocksAfter(blockIndex, mappedBlocks, true);
    return true;
  };

  const parsedBandPreview = parseBandPasteText(bandRawText);

  const handleBandModalPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const pastedFiles = items
      .filter(
        (item) =>
          item.kind === 'file' &&
          (item.type.startsWith('image/') || item.type.startsWith('video/')),
      )
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));

    if (pastedFiles.length > 0) {
      setBandAttachedFiles((prev) => [...prev, ...pastedFiles]);
    }

    const html = e.clipboardData?.getData('text/html') ?? '';
    const plain = e.clipboardData?.getData('text/plain') ?? '';
    if (html && /(?:<img\b|<video\b|<iframe\b|background-image\s*:)/i.test(html)) {
      const parsed = parseRichClipboardHtml(html, plain);
      if (parsed.imageUrls.length > 0 || parsed.videoUrls.length > 0) {
        setBandRichBlocks((prev) => (bandRawText.trim() ? [...prev, ...parsed.blocks] : parsed.blocks));
        setBandExtractedImages((prev) => {
          const base = bandRawText.trim() ? [...prev] : [];
          parsed.imageUrls.forEach((u) => {
            if (!base.includes(u)) base.push(u);
          });
          return base;
        });
        setBandExtractedVideos((prev) => {
          const base = bandRawText.trim() ? [...prev] : [];
          parsed.videoUrls.forEach((u) => {
            if (!base.includes(u)) base.push(u);
          });
          return base;
        });
        if (parsed.bandUrl && !bandSourceUrl.trim()) {
          setBandSourceUrl(parsed.bandUrl);
        }
      }
    }
  };

  const handleApplyBandImport = () => {
    const effectiveTitle =
      parsedBandPreview.title ||
      (bandAttachedFiles.length > 0 || bandExtractedImages.length > 0
        ? lang === 'kr'
          ? 'BAND 공유 게시물'
          : 'Shared from BAND'
        : '');
    const effectiveBody = parsedBandPreview.body;
    const effectiveBandUrl = bandSourceUrl.trim() || parsedBandPreview.bandUrl;
    const allVideoUrls = [...new Set([...parsedBandPreview.videoUrls, ...bandExtractedVideos])];
    if (bandExtraVideoUrl.trim()) {
      const normalized = /^https?:\/\//i.test(bandExtraVideoUrl.trim())
        ? bandExtraVideoUrl.trim()
        : `https://${bandExtraVideoUrl.trim()}`;
      if (!allVideoUrls.includes(normalized)) allVideoUrls.push(normalized);
    }

    if (
      !effectiveTitle &&
      !effectiveBody &&
      !effectiveBandUrl &&
      allVideoUrls.length === 0 &&
      bandAttachedFiles.length === 0 &&
      bandExtractedImages.length === 0
    ) {
      setErrorMsg(
        lang === 'kr'
          ? 'BAND에서 복사한 글이나 링크, 또는 사진/동영상을 하나 이상 넣어 주세요.'
          : 'Please paste BAND post text/link or attach at least one photo/video.',
      );
      return;
    }

    const oversized = bandAttachedFiles.find(
      (f) => isDirectVideoFile(f) && f.size > 50 * 1024 * 1024,
    );
    if (oversized) {
      setErrorMsg(
        lang === 'kr'
          ? `"${oversized.name}" 동영상은 50MB 이하만 업로드할 수 있습니다.`
          : `"${oversized.name}" exceeds the 50MB video limit.`,
      );
      return;
    }

    const nextBlocks: EditorBlock[] = [];
    const allowedImages = new Set(bandExtractedImages);
    const placedVideos = new Set<string>();

    if (bandRichBlocks.length > 0 && (bandExtractedImages.length > 0 || bandExtractedVideos.length > 0)) {
      bandRichBlocks.forEach((blk, idx) => {
        if (blk.type === 'image') {
          if (!allowedImages.has(blk.url)) return;
          nextBlocks.push(richBlockToEditorBlock(blk, idx));
        } else if (blk.type === 'video') {
          placedVideos.add(blk.url);
          nextBlocks.push(richBlockToEditorBlock(blk, idx));
        } else if (blk.text.trim()) {
          nextBlocks.push({ id: makeBlockId(), type: 'text', text: blk.text });
        }
      });
    } else if (effectiveBody) {
      nextBlocks.push({ id: makeBlockId(), type: 'text', text: effectiveBody });
    }

    for (const file of bandAttachedFiles) {
      if (isDirectVideoFile(file)) {
        nextBlocks.push({
          id: makeBlockId(),
          type: 'video',
          file,
          previewUrl: trackObjectUrl(file),
          caption: '',
        });
      } else if (isImageFile(file)) {
        nextBlocks.push({
          id: makeBlockId(),
          type: 'image',
          file,
          previewUrl: trackObjectUrl(file),
          caption: '',
        });
      }
    }
    for (const vUrl of allVideoUrls) {
      if (placedVideos.has(vUrl)) continue;
      nextBlocks.push({
        id: makeBlockId(),
        type: 'video',
        existingUrl: vUrl,
        previewUrl: vUrl,
        caption: '',
      });
    }
    if (effectiveBandUrl) {
      const normBand = /^https?:\/\//i.test(effectiveBandUrl)
        ? effectiveBandUrl
        : `https://${effectiveBandUrl}`;
      nextBlocks.push({
        id: makeBlockId(),
        type: 'band_link',
        url: normBand,
        label: lang === 'kr' ? '네이버 BAND 원문 게시글 보기' : 'View Original Post on Naver BAND',
      });
    }
    if (nextBlocks.length === 0 || nextBlocks[nextBlocks.length - 1].type !== 'text') {
      nextBlocks.push({ id: makeBlockId(), type: 'text', text: '' });
    }

    if (effectiveTitle) {
      setTitle(effectiveTitle);
    }
    setBlocks(nextBlocks);
    setFocusedBlockId(nextBlocks[0].id);
    setDirty(true);
    setErrorMsg('');
    setBandImportOpen(false);
    setBandRawText('');
    setBandSourceUrl('');
    setBandExtraVideoUrl('');
    setBandAttachedFiles([]);
    setBandRichBlocks([]);
    setBandExtractedImages([]);
    setBandExtractedVideos([]);
  };

  const handleAddTextParagraph = (afterIndex?: number) => {
    const targetIdx = afterIndex ?? getActiveInsertIndex();
    const newId = makeBlockId();
    setDirty(true);
    setBlocks((prev) => {
      const next = [...prev];
      next.splice(targetIdx + 1, 0, { id: newId, type: 'text', text: '' });
      return next;
    });
    setFocusedBlockId(newId);
    pendingFocusRef.current = { id: newId, cursor: 0 };
  };

  const insertFormattingSnippet = (snippet: string) => {
    setDirty(true);
    let targetIdx = blocks.findIndex((b) => b.id === focusedBlockId && b.type === 'text');
    if (targetIdx < 0) {
      for (let i = blocks.length - 1; i >= 0; i--) {
        if (blocks[i].type === 'text') {
          targetIdx = i;
          break;
        }
      }
    }
    if (targetIdx < 0) {
      const newId = makeBlockId();
      setBlocks((prev) => [...prev, { id: newId, type: 'text', text: snippet }]);
      setFocusedBlockId(newId);
      pendingFocusRef.current = { id: newId, cursor: snippet.length };
      return;
    }

    const blk = blocks[targetIdx];
    if (blk.type !== 'text') return;
    const el = textareaMapRef.current[blk.id];
    const start = el ? el.selectionStart : blk.text.length;
    const end = el ? el.selectionEnd : start;
    const before = blk.text.slice(0, start);
    const selected = blk.text.slice(start, end);
    const after = blk.text.slice(end);
    const needsLeadingNewline = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
    const insertion = `${needsLeadingNewline}${snippet}${selected}`;
    const updatedText = `${before}${insertion}${after}`;
    const nextCursor = before.length + insertion.length;

    setBlocks((prev) =>
      prev.map((item, i) =>
        i === targetIdx && item.type === 'text' ? { ...item, text: updatedText } : item,
      ),
    );
    setFocusedBlockId(blk.id);
    pendingFocusRef.current = { id: blk.id, cursor: nextCursor };
  };

  const handleMoveBlock = (idx: number, dir: -1 | 1) => {
    setDirty(true);
    setBlocks((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleRemoveBlock = (idx: number) => {
    const removed = blocks[idx];
    if ((removed?.type === 'image' || removed?.type === 'video') && removed.file) {
      revokeOneUrl(removed.previewUrl);
    }
    setDirty(true);
    setBlocks((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      return next.length > 0 ? next : [{ id: makeBlockId(), type: 'text', text: '' }];
    });
  };

  const submitPost = async () => {
    if (publishing) return;
    const hasContent = blocks.some((b) => (b.type === 'text' ? b.text.trim().length > 0 : true));
    if (!title.trim() || !hasContent) {
      setErrorMsg(
        lang === 'kr'
          ? '제목과 본문(또는 사진/동영상)을 입력해 주세요.'
          : 'Please enter a title and write text or add media.',
      );
      return;
    }
    setPublishing(true);
    setErrorMsg('');
    try {
      const imageBlocks = blocks.filter((b) => b.type === 'image');
      const perImageDbBudget = Math.max(
        260_000,
        Math.floor(2_000_000 / Math.max(1, imageBlocks.length)),
      );
      const newFilesCount = blocks.filter(
        (b) => (b.type === 'image' || b.type === 'video') && Boolean(b.file),
      ).length;
      if (newFilesCount > 0) {
        setUploadProgress({ done: 0, total: newFilesCount });
      }

      const finalBlocks: PostContentBlock[] = [];
      let uploadedIdx = 0;

      for (const blk of blocks) {
        if (blk.type === 'text') {
          if (blk.text.trim()) finalBlocks.push({ type: 'text', text: blk.text.trim() });
        } else if (blk.type === 'image') {
          if (blk.file) {
            const url = await api.uploadInlineImage(blk.file, perImageDbBudget);
            uploadedIdx += 1;
            setUploadProgress({ done: uploadedIdx, total: newFilesCount });
            revokeOneUrl(blk.previewUrl);
            setBlocks((prev) =>
              prev.map((item) =>
                item.id === blk.id && item.type === 'image'
                  ? { ...item, file: undefined, existingUrl: url, previewUrl: url }
                  : item,
              ),
            );
            finalBlocks.push({
              type: 'image',
              url,
              caption: blk.caption.trim() || undefined,
            });
          } else if (blk.existingUrl) {
            finalBlocks.push({
              type: 'image',
              url: blk.existingUrl,
              caption: blk.caption.trim() || undefined,
            });
          }
        } else if (blk.type === 'video') {
          if (blk.file) {
            const url = await api.uploadInlineVideo(blk.file);
            uploadedIdx += 1;
            setUploadProgress({ done: uploadedIdx, total: newFilesCount });
            revokeOneUrl(blk.previewUrl);
            setBlocks((prev) =>
              prev.map((item) =>
                item.id === blk.id && item.type === 'video'
                  ? { ...item, file: undefined, existingUrl: url, previewUrl: url }
                  : item,
              ),
            );
            finalBlocks.push({
              type: 'video',
              url,
              caption: blk.caption.trim() || undefined,
            });
          } else if (blk.existingUrl) {
            finalBlocks.push({
              type: 'video',
              url: blk.existingUrl,
              caption: blk.caption.trim() || undefined,
            });
          }
        } else if (blk.type === 'band_link' && blk.url.trim()) {
          finalBlocks.push({
            type: 'band_link',
            url: blk.url.trim(),
            label: blk.label.trim() || undefined,
          });
        }
      }

      const serialized = serializeRichPostBlocks(finalBlocks);
      if (editingPost) {
        await api.updateBoardPost(editingPost.id, {
          category,
          title: title.trim(),
          content: serialized,
        });
        await onSaved('edit');
      } else {
        await api.createBoardPost({
          category,
          title: title.trim(),
          content: serialized,
        });
        await onSaved('create');
      }
      setDirty(false);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save post.');
    } finally {
      setPublishing(false);
      setUploadProgress(null);
    }
  };
  submitRef.current = submitPost;

  const previewBlocks: PostContentBlock[] = blocks
    .map((b): PostContentBlock | null => {
      if (b.type === 'text') {
        return b.text.trim() ? { type: 'text', text: b.text.trim() } : null;
      }
      if (b.type === 'image') {
        return { type: 'image', url: b.previewUrl, caption: b.caption.trim() || undefined };
      }
      if (b.type === 'video') {
        return { type: 'video', url: b.previewUrl, caption: b.caption.trim() || undefined };
      }
      return b.url.trim()
        ? { type: 'band_link', url: b.url.trim(), label: b.label.trim() || undefined }
        : null;
    })
    .filter((b): b is PostContentBlock => b !== null);

  const selectedCatMeta = CATEGORY_OPTIONS.find((c) => c.id === category) ?? CATEGORY_OPTIONS[0];
  const previewAuthorName = editingPost?.authorName || currentUser?.name || 'OCGB Member';
  const previewDate = editingPost?.publishedAt ? new Date(editingPost.publishedAt) : new Date();

  return (
    <div
      className="fixed inset-0 h-[100dvh] z-50 bg-[#faf7f1] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={editingPost ? 'Edit Club Post' : 'Write Club Post'}
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes('Files') && !bandImportOpen) {
          dragDepthRef.current += 1;
          setIsDraggingOver(true);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files') && !bandImportOpen) {
          e.preventDefault();
        }
      }}
      onDragLeave={() => {
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setIsDraggingOver(false);
      }}
      onDrop={(e) => {
        if (bandImportOpen) return;
        e.preventDefault();
        dragDepthRef.current = 0;
        setIsDraggingOver(false);
        const droppedFiles = Array.from(e.dataTransfer.files ?? []);
        if (droppedFiles.length > 0) {
          insertMediaFilesAfter(getActiveInsertIndex(), droppedFiles, true);
        }
      }}
    >
      {/* Full-Canvas Drag-and-Drop Overlay */}
      {isDraggingOver && (
        <div className="pointer-events-none fixed inset-4 z-50 rounded-3xl border-2 border-dashed border-[#9b1c22] bg-[#0c2340]/85 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-3">
          <UploadCloud className="w-12 h-12 text-[#e6c98a]" />
          <p className="text-lg sm:text-xl font-extrabold text-center px-4">
            {lang === 'kr'
              ? '사진 또는 동영상(MP4/MOV)을 놓으면 본문에 바로 삽입됩니다'
              : 'Drop photos or videos (MP4/MOV) anywhere to insert into your post'}
          </p>
          <p className="text-xs sm:text-sm text-white/75">
            {lang === 'kr' ? '사진 여러 장 · 50MB 이하 동영상 지원' : 'Multiple photos & videos up to 50MB'}
          </p>
        </div>
      )}

      {/* TOP STUDIO HEADER BAR */}
      <header className="shrink-0 bg-white/95 backdrop-blur-md border-b border-[#e5decb] px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleRequestClose}
            disabled={publishing}
            aria-label={lang === 'kr' ? '게시판으로 돌아가기' : 'Back to board'}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#354c66] hover:bg-[#f2ece0] hover:text-[#0e2847] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'kr' ? '게시판으로' : 'Back'}</span>
          </button>

          {!editingPost && (
            <button
              type="button"
              disabled={publishing}
              onClick={() => setBandImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#eefaf3] hover:bg-[#03c75a] text-[#0c6b37] hover:text-white border border-[#b7e4c7] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">
                {lang === 'kr' ? 'BAND 글 가져오기' : 'Import from BAND'}
              </span>
              <span className="md:hidden">BAND</span>
            </button>
          )}
        </div>

        {/* Center: Write / Preview Segmented Toggle */}
        <div className="flex items-center bg-[#f3ede0] p-1 rounded-xl border border-[#e3dac7] shrink-0">
          <button
            type="button"
            disabled={publishing}
            onClick={() => setMode('write')}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              mode === 'write'
                ? 'bg-white text-[#0e2847] shadow-xs'
                : 'text-[#5a6d82] hover:text-[#0e2847]'
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>{lang === 'kr' ? '작성' : 'Write'}</span>
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => setMode('preview')}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              mode === 'preview'
                ? 'bg-white text-[#0e2847] shadow-xs'
                : 'text-[#5a6d82] hover:text-[#0e2847]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{lang === 'kr' ? '미리보기' : 'Preview'}</span>
          </button>
        </div>

        {/* Right: Stats + Primary Publish CTA */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden xl:inline-flex items-center gap-1.5 text-xs font-semibold text-[#6b7d91] tabular-nums">
            <span>
              {lang === 'kr' ? `${charCount.toLocaleString()}자` : `${charCount.toLocaleString()} chars`}
            </span>
            <span>&middot;</span>
            <span>{lang === 'kr' ? `사진 ${photoCount}` : `${photoCount} img`}</span>
            {videoCount > 0 && (
              <>
                <span>&middot;</span>
                <span>{lang === 'kr' ? `영상 ${videoCount}` : `${videoCount} vid`}</span>
              </>
            )}
          </span>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void submitPost()}
            className="min-h-[40px] inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-xl bg-[#9b1c22] hover:bg-[#82151a] disabled:opacity-55 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            {publishing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span className="sm:hidden">
                  {uploadProgress ? `${uploadProgress.done}/${uploadProgress.total}` : '...'}
                </span>
                <span className="hidden sm:inline">
                  {uploadProgress
                    ? lang === 'kr'
                      ? `미디어 업로드 (${uploadProgress.done}/${uploadProgress.total})...`
                      : `Uploading (${uploadProgress.done}/${uploadProgress.total})...`
                    : lang === 'kr'
                      ? '저장 중...'
                      : 'Saving...'}
                </span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {editingPost
                    ? lang === 'kr'
                      ? '수정 저장'
                      : 'Save'
                    : lang === 'kr'
                      ? '게시하기'
                      : 'Publish'}
                </span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* MAIN SCROLLABLE EDITORIAL CANVAS */}
      <main className="flex-1 overflow-y-auto px-3 sm:px-6 lg:px-10 py-5 sm:py-9 pb-28">
        <div className="max-w-4xl mx-auto">
          {errorMsg && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm font-bold text-red-700 flex items-center justify-between gap-3">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg('')}
                className="text-red-500 hover:text-red-700 text-xs font-extrabold cursor-pointer shrink-0"
              >
                {lang === 'kr' ? '닫기' : 'Dismiss'}
              </button>
            </div>
          )}

          {mode === 'write' ? (
            <div className="bg-white rounded-3xl border border-[#e6dfd1] shadow-[0_8px_36px_rgba(14,40,71,0.06)] px-5 sm:px-12 lg:px-14 py-6 sm:py-10">
              {/* Category Pill Picker */}
              <div className="flex items-center gap-2 mb-5 overflow-x-auto pb-1 -mx-1 px-1">
                {CATEGORY_OPTIONS.map((opt) => {
                  const isActive = category === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCategory(opt.id);
                        setDirty(true);
                      }}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                        isActive
                          ? opt.activeCls
                          : 'bg-[#faf7f1] border-[#e2d9c6] text-[#455b74] hover:border-[#0e2847] hover:text-[#0e2847]'
                      }`}
                    >
                      <span>{opt.accent}</span>
                      <span>{lang === 'kr' ? opt.kr : opt.en}</span>
                    </button>
                  );
                })}
              </div>

              {/* Wrapping Auto-Grow Editorial Title */}
              <div className="pb-4 border-b border-[#efe8d8]">
                <AutoGrowTextarea
                  value={title}
                  minHeightPx={44}
                  onChange={(val) => {
                    setTitle(val.replace(/\r?\n/g, ' '));
                    setDirty(true);
                  }}
                  onFocus={() => {}}
                  onPasteMedia={(files) => insertMediaFilesAfter(0, files, false)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const firstText = blocks.find((b) => b.type === 'text');
                      if (firstText) {
                        setFocusedBlockId(firstText.id);
                        textareaMapRef.current[firstText.id]?.focus();
                      }
                    }
                  }}
                  placeholder={
                    lang === 'kr' ? '제목을 입력하세요...' : 'Enter a compelling title...'
                  }
                  className="w-full resize-none bg-transparent text-2xl sm:text-[32px] font-extrabold text-[#0e2847] placeholder:text-[#b5c0cc] leading-snug tracking-tight focus:outline-none overflow-hidden"
                />
              </div>

              {/* Writing Hint Strip */}
              <div className="mt-3 mb-5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#7c8c9e] font-medium">
                <span>
                  {lang === 'kr'
                    ? '사진·동영상(MP4/MOV)·YouTube 링크를 하단 툴바, 드래그 앤 드롭, 붙여넣기(Ctrl+V)로 바로 넣을 수 있습니다.'
                    : 'Insert photos, videos (MP4/MOV), or YouTube/BAND links via toolbar, drag & drop, or paste.'}
                </span>
                <span className="hidden sm:inline text-[#98a6b5]">
                  {lang === 'kr' ? '단축키: Ctrl+Enter 게시' : 'Shortcut: Ctrl/Cmd+Enter'}
                </span>
              </div>

              {/* Clean Seamless Document Blocks */}
              <div className="space-y-1">
                {blocks.map((blk, idx) => {
                  const isBlockFocused = focusedBlockId === blk.id;
                  const isLastBlock = idx === blocks.length - 1;
                  return (
                    <div key={blk.id} className="group/block relative">
                      {blk.type === 'text' ? (
                        <div className="rounded-2xl transition-colors focus-within:bg-[#fdfbf7]/80 px-1 py-1">
                          {blocks.length > 1 && (
                            <div
                              className={`flex items-center justify-end gap-1 mb-1 transition-opacity ${
                                isBlockFocused
                                  ? 'opacity-100'
                                  : 'opacity-0 group-hover/block:opacity-100 focus-within:opacity-100'
                              }`}
                            >
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveBlock(idx, -1)}
                                className="w-8 h-8 rounded-lg border border-[#e6dfd1] bg-white hover:bg-[#f2ece0] disabled:opacity-30 flex items-center justify-center text-[#354c66] cursor-pointer"
                                title={lang === 'kr' ? '위로 이동' : 'Move up'}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === blocks.length - 1}
                                onClick={() => handleMoveBlock(idx, 1)}
                                className="w-8 h-8 rounded-lg border border-[#e6dfd1] bg-white hover:bg-[#f2ece0] disabled:opacity-30 flex items-center justify-center text-[#354c66] cursor-pointer"
                                title={lang === 'kr' ? '아래로 이동' : 'Move down'}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(idx)}
                                className="w-8 h-8 rounded-lg border border-red-200/80 bg-white hover:bg-red-50 text-[#9b1c22] flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '문단 삭제' : 'Remove paragraph'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          <AutoGrowTextarea
                            value={blk.text}
                            onChange={(val) => {
                              setDirty(true);
                              setBlocks((prev) =>
                                prev.map((item) =>
                                  item.id === blk.id && item.type === 'text'
                                    ? { ...item, text: val }
                                    : item,
                                ),
                              );
                            }}
                            onFocus={() => setFocusedBlockId(blk.id)}
                            onPasteMedia={(files) => insertMediaFilesAfter(idx, files, true)}
                            onPasteRichHtml={(html, plain) =>
                              handlePasteRichHtmlInBody(idx, html, plain)
                            }
                            minHeightPx={idx === 0 && blocks.length === 1 ? 260 : 96}
                            textareaRef={(el) => {
                              textareaMapRef.current[blk.id] = el;
                            }}
                            placeholder={
                              idx === 0
                                ? lang === 'kr'
                                  ? '라운드 이야기, 스윙 팁, 코스 후기나 동호회 소식을 편하게 작성해 보세요...'
                                  : 'Tell your round story, share a golf tip, or post club news...'
                                : lang === 'kr'
                                  ? '이어서 내용을 작성하세요...'
                                  : 'Continue writing...'
                            }
                          />
                        </div>
                      ) : blk.type === 'image' ? (
                        <div className="my-4 rounded-2xl border border-[#e5decb] bg-[#faf7f1] overflow-hidden shadow-2xs">
                          <div className="relative bg-[#f4efe4] flex items-center justify-center">
                            <img
                              src={blk.previewUrl}
                              alt={blk.caption || 'Inserted photo'}
                              referrerPolicy="no-referrer"
                              className="w-full max-h-[480px] object-contain"
                            />
                            <div className="absolute top-3 right-3 flex items-center gap-1 bg-black/65 backdrop-blur-xs rounded-full p-1 text-white">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveBlock(idx, -1)}
                                className="w-8 h-8 rounded-full hover:bg-white/20 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '위로 이동' : 'Move up'}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === blocks.length - 1}
                                onClick={() => handleMoveBlock(idx, 1)}
                                className="w-8 h-8 rounded-full hover:bg-white/20 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '아래로 이동' : 'Move down'}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(idx)}
                                className="w-8 h-8 rounded-full hover:bg-[#9b1c22] flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '사진 제거' : 'Remove photo'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="px-4 py-2.5 bg-white border-t border-[#ece4d3]">
                            <input
                              type="text"
                              value={blk.caption}
                              onFocus={() => setFocusedBlockId(blk.id)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDirty(true);
                                setBlocks((prev) =>
                                  prev.map((item) =>
                                    item.id === blk.id && item.type === 'image'
                                      ? { ...item, caption: val }
                                      : item,
                                  ),
                                );
                              }}
                              placeholder={
                                lang === 'kr'
                                  ? '사진 설명을 입력하세요 (선택)...'
                                  : 'Add a caption for this photo (optional)...'
                              }
                              className="w-full text-center bg-transparent text-xs sm:text-[13px] font-medium text-[#475e77] placeholder:text-[#a2b0bf] focus:outline-none"
                            />
                          </div>
                        </div>
                      ) : blk.type === 'video' ? (
                        <div className="my-4 rounded-2xl border border-[#d6ccb9] bg-[#faf7f1] overflow-hidden shadow-2xs">
                          <div className="relative bg-black flex items-center justify-center">
                            {(() => {
                              const parsed = parseEmbeddableVideo(blk.previewUrl);
                              if (parsed.kind === 'youtube' || parsed.kind === 'vimeo') {
                                return (
                                  <div className="w-full aspect-video">
                                    <iframe
                                      src={parsed.embedUrl}
                                      title="Video preview"
                                      className="w-full h-full"
                                      allowFullScreen
                                    />
                                  </div>
                                );
                              }
                              if (parsed.kind === 'direct') {
                                return (
                                  <video
                                    src={parsed.embedUrl}
                                    controls
                                    playsInline
                                    preload="metadata"
                                    className="w-full max-h-[460px]"
                                  />
                                );
                              }
                              return (
                                <div className="w-full bg-[#eefaf3] px-5 py-6 flex items-center gap-3 text-[#0c6b37]">
                                  <PlayCircle className="w-8 h-8 text-[#03c75a] shrink-0" />
                                  <div className="min-w-0">
                                    <div className="text-sm font-extrabold">
                                      {lang === 'kr' ? '동영상 링크 블록' : 'Video Link Block'}
                                    </div>
                                    <div className="text-xs truncate opacity-80">{blk.previewUrl}</div>
                                  </div>
                                </div>
                              );
                            })()}

                            <div className="absolute top-3 right-3 flex items-center gap-1 bg-black/70 backdrop-blur-xs rounded-full p-1 text-white">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveBlock(idx, -1)}
                                className="w-8 h-8 rounded-full hover:bg-white/20 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '위로 이동' : 'Move up'}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === blocks.length - 1}
                                onClick={() => handleMoveBlock(idx, 1)}
                                className="w-8 h-8 rounded-full hover:bg-white/20 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '아래로 이동' : 'Move down'}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(idx)}
                                className="w-8 h-8 rounded-full hover:bg-[#9b1c22] flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '동영상 제거' : 'Remove video'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="px-4 py-2.5 bg-white border-t border-[#ece4d3]">
                            <input
                              type="text"
                              value={blk.caption}
                              onFocus={() => setFocusedBlockId(blk.id)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDirty(true);
                                setBlocks((prev) =>
                                  prev.map((item) =>
                                    item.id === blk.id && item.type === 'video'
                                      ? { ...item, caption: val }
                                      : item,
                                  ),
                                );
                              }}
                              placeholder={
                                lang === 'kr'
                                  ? '동영상 설명을 입력하세요 (선택)...'
                                  : 'Add a caption for this video (optional)...'
                              }
                              className="w-full text-center bg-transparent text-xs sm:text-[13px] font-medium text-[#475e77] placeholder:text-[#a2b0bf] focus:outline-none"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="my-3 rounded-2xl border border-[#b7e4c7] bg-[#eefaf3] px-4 py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="px-2 py-0.5 rounded bg-[#03c75a] text-white text-[10px] font-extrabold shrink-0">
                              BAND
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[#0c6b37]">
                                {blk.label ||
                                  (lang === 'kr'
                                    ? '네이버 BAND 원문 게시글 링크'
                                    : 'Original Naver BAND Post Link')}
                              </div>
                              <div className="text-[11px] text-[#357a54] truncate">{blk.url}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveBlock(idx)}
                            className="w-7 h-7 rounded-full hover:bg-red-100 text-[#9b1c22] flex items-center justify-center shrink-0 cursor-pointer"
                            title={lang === 'kr' ? '링크 제거' : 'Remove link'}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* Between-Blocks Insertion Hairline */}
                      <div
                        className={`my-1.5 flex items-center gap-2 transition-opacity ${
                          isLastBlock
                            ? 'opacity-75 hover:opacity-100'
                            : 'opacity-100 sm:opacity-0 sm:group-hover/block:opacity-100 sm:hover:opacity-100 focus-within:opacity-100'
                        }`}
                      >
                        <div className="flex-1 h-px bg-[#eee7d8]" />
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f5efe2] hover:bg-[#0e2847] hover:text-white text-[#475e77] text-[11px] font-bold cursor-pointer transition-colors">
                          <ImagePlus className="w-3 h-3" />
                          <span>{lang === 'kr' ? '사진·동영상 삽입' : 'Insert photo/video'}</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*,video/*"
                            onChange={(e) => {
                              const files = Array.from(e.target.files ?? []);
                              e.target.value = '';
                              if (files.length > 0) insertMediaFilesAfter(idx, files, false);
                            }}
                            className="hidden"
                          />
                        </label>
                        {(blk.type === 'image' || blk.type === 'video') && (
                          <button
                            type="button"
                            onClick={() => handleAddTextParagraph(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f5efe2] hover:bg-[#0e2847] hover:text-white text-[#475e77] text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{lang === 'kr' ? '글 추가' : 'Add text'}</span>
                          </button>
                        )}
                        <div className="flex-1 h-px bg-[#eee7d8]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* LIVE EDITORIAL PREVIEW */
            <article className="bg-white rounded-3xl border border-[#e6dfd1] shadow-[0_8px_36px_rgba(14,40,71,0.06)] px-6 sm:px-12 lg:px-14 py-8 sm:py-12">
              <div className="flex items-center gap-2.5 mb-4">
                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold ${selectedCatMeta.activeCls}`}
                >
                  <span>{selectedCatMeta.accent}</span>
                  <span>{lang === 'kr' ? selectedCatMeta.kr : selectedCatMeta.en}</span>
                </span>
                <span className="text-xs font-semibold text-[#6b7d91]">
                  {lang === 'kr' ? '실시간 미리보기' : 'Live Preview'}
                </span>
              </div>

              <h1
                className={`${
                  lang === 'en' ? 'font-editorial italic' : 'font-kr'
                } font-extrabold text-2xl sm:text-4xl text-[#0e2847] leading-snug tracking-tight`}
              >
                {title.trim() || (lang === 'kr' ? '(제목 없음)' : '(Untitled Post)')}
              </h1>

              <div className="mt-4 pb-6 mb-7 border-b border-[#efe8d8] flex items-center gap-3 text-xs text-[#5a6d82] font-semibold">
                {!editingPost && currentUser?.profilePhoto ? (
                  <img
                    src={currentUser.profilePhoto}
                    alt={previewAuthorName}
                    className="w-9 h-9 rounded-full object-cover border border-[#e3dac7]"
                  />
                ) : (
                  <span className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0e2847] to-[#1e4675] text-[#e6c98a] font-extrabold flex items-center justify-center">
                    {previewAuthorName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div>
                  <div className="text-[#0e2847] font-extrabold text-sm">{previewAuthorName}</div>
                  <div className="text-[11px] text-[#7a8b9d]">
                    {previewDate.toLocaleDateString(lang === 'kr' ? 'ko-KR' : 'en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </div>
                </div>
              </div>

              {previewBlocks.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#8a99aa] font-medium">
                  {lang === 'kr'
                    ? '아직 작성된 본문이 없습니다. "작성" 탭에서 내용을 입력해 보세요.'
                    : 'Nothing to preview yet. Switch back to Write to add content.'}
                </p>
              ) : (
                <RichPostContent lang={lang} blocks={previewBlocks} title={title} />
              )}
            </article>
          )}
        </div>
      </main>

      {/* FLOATING BOTTOM STUDIO TOOLBAR */}
      {mode === 'write' && (
        <div className="shrink-0 bg-white/95 backdrop-blur-md border-t border-[#e5decb] px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => toolbarPhotoInputRef.current?.click()}
                aria-label={lang === 'kr' ? '사진 삽입' : 'Insert photos'}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0e2847] hover:bg-[#193d68] text-white text-xs font-extrabold cursor-pointer transition-colors shadow-2xs"
              >
                <ImagePlus className="w-4 h-4 text-[#e6c98a]" />
                <span>{lang === 'kr' ? '사진 삽입' : 'Photos'}</span>
              </button>
              <input
                ref={toolbarPhotoInputRef}
                type="file"
                multiple
                accept="image/*"
                onChange={handleToolbarPhotoPick}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => setVideoModalOpen(true)}
                aria-label={lang === 'kr' ? '동영상 삽입' : 'Insert video'}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#9b1c22]/10 hover:bg-[#9b1c22] text-[#9b1c22] hover:text-white border border-[#9b1c22]/25 text-xs font-extrabold cursor-pointer transition-colors"
              >
                <Film className="w-4 h-4" />
                <span>{lang === 'kr' ? '동영상' : 'Video'}</span>
              </button>
              <input
                ref={toolbarVideoInputRef}
                type="file"
                accept="video/*"
                onChange={handleToolbarVideoPick}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => insertFormattingSnippet('## ')}
                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#f5efe2] hover:bg-[#ebe1cd] text-[#0e2847] text-xs font-bold cursor-pointer transition-colors"
                title={lang === 'kr' ? '소제목 추가 (## )' : 'Insert subheading (## )'}
                aria-label={lang === 'kr' ? '소제목 추가' : 'Insert subheading'}
              >
                <Heading2 className="w-3.5 h-3.5 text-[#9b1c22]" />
                <span className="hidden sm:inline">{lang === 'kr' ? '소제목' : 'Heading'}</span>
              </button>

              <button
                type="button"
                onClick={() => insertFormattingSnippet('> ')}
                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#f5efe2] hover:bg-[#ebe1cd] text-[#0e2847] text-xs font-bold cursor-pointer transition-colors"
                title={lang === 'kr' ? '핵심 팁 · 인용구 추가 (> )' : 'Insert quote / tip callout (> )'}
                aria-label={lang === 'kr' ? '핵심 팁 · 인용구 추가' : 'Insert callout'}
              >
                <Quote className="w-3.5 h-3.5 text-[#1b6b4a]" />
                <span className="hidden sm:inline">{lang === 'kr' ? '핵심 팁·인용' : 'Callout'}</span>
              </button>

              <button
                type="button"
                onClick={() => insertFormattingSnippet('---\n\n')}
                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#f5efe2] hover:bg-[#ebe1cd] text-[#0e2847] text-xs font-bold cursor-pointer transition-colors"
                title={lang === 'kr' ? '구분선 삽입 (---)' : 'Insert divider (---)'}
                aria-label={lang === 'kr' ? '구분선 삽입' : 'Insert divider'}
              >
                <Minus className="w-3.5 h-3.5 text-[#5a6d82]" />
                <span className="hidden sm:inline">{lang === 'kr' ? '구분선' : 'Divider'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleAddTextParagraph()}
                className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#f5efe2] hover:bg-[#ebe1cd] text-[#0e2847] text-xs font-bold cursor-pointer transition-colors"
                title={lang === 'kr' ? '새 문단 추가' : 'Add new paragraph'}
                aria-label={lang === 'kr' ? '새 문단 추가' : 'Add new paragraph'}
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{lang === 'kr' ? '새 문단' : 'Paragraph'}</span>
              </button>
            </div>

            <div className="hidden md:flex items-center gap-1.5 text-[11px] font-semibold text-[#6b7d91]">
              <Sparkles className="w-3.5 h-3.5 text-[#b48a3e]" />
              <span>
                {lang === 'kr'
                  ? '사진 원본 + MP4/MOV 동영상 CDN 저장'
                  : 'Original photos + MP4/MOV videos on CDN'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* QUICK VIDEO INSERT MODAL (Upload MP4/MOV OR Paste YouTube/BAND Link) */}
      {videoModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setVideoModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white border border-[#e3dac7] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#ece4d3] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="w-5 h-5 text-[#9b1c22]" />
                <h3 className="font-extrabold text-base text-[#0e2847]">
                  {lang === 'kr' ? '동영상 삽입 (파일 업로드 · 링크)' : 'Insert Video (Upload or Link)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVideoModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#f4efe3] hover:bg-[#e7decb] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#0e2847]" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Option A: Direct MP4 / MOV Upload */}
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#4b6078] mb-2">
                  {lang === 'kr' ? '방법 1. 동영상 파일 직접 올리기 (최대 50MB)' : 'Option 1. Upload Video File (up to 50MB)'}
                </p>
                <button
                  type="button"
                  onClick={() => toolbarVideoInputRef.current?.click()}
                  className="w-full py-5 px-4 rounded-2xl border-2 border-dashed border-[#d6ccb9] hover:border-[#9b1c22] bg-[#faf7f1] hover:bg-[#fffaf5] flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <UploadCloud className="w-7 h-7 text-[#9b1c22]" />
                  <span className="text-sm font-extrabold text-[#0e2847]">
                    {lang === 'kr' ? 'MP4 / MOV / WEBM 파일 선택하기' : 'Choose MP4 / MOV / WEBM File'}
                  </span>
                  <span className="text-[11px] text-[#6b7d91]">
                    {lang === 'kr' ? '스윙 영상이나 라운드 클립을 바로 재생할 수 있습니다' : 'Plays natively inline inside your post'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-[#ece4d3]" />
                <span className="text-[11px] font-bold text-[#8a9aad] uppercase">OR</span>
                <div className="flex-1 h-px bg-[#ece4d3]" />
              </div>

              {/* Option B: YouTube / Vimeo / BAND Video URL */}
              <form onSubmit={handleInsertVideoUrl} className="space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#4b6078]">
                  {lang === 'kr'
                    ? '방법 2. YouTube / Shorts / Vimeo / BAND 영상 링크'
                    : 'Option 2. Paste YouTube, Vimeo, or BAND Video URL'}
                </p>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-[#6b7d91] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="https://youtu.be/... 또는 https://www.band.us/band/..."
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] focus:outline-none text-sm text-[#0e2847]"
                  />
                </div>
                <input
                  type="text"
                  value={videoCaptionInput}
                  onChange={(e) => setVideoCaptionInput(e.target.value)}
                  placeholder={lang === 'kr' ? '동영상 설명 (선택)' : 'Video caption (optional)'}
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] focus:outline-none text-xs text-[#0e2847]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#0e2847] hover:bg-[#193d68] text-white text-xs sm:text-sm font-extrabold cursor-pointer transition-colors"
                >
                  {lang === 'kr' ? '동영상 링크 본문에 삽입' : 'Insert Video Link'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* EASY BAND POST IMPORTER MODAL */}
      {bandImportOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
          onClick={() => setBandImportOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white border border-[#e3dac7] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-[#ece4d3] px-6 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#03c75a]/15 text-[#03c75a] flex items-center justify-center">
                  <ClipboardPaste className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg text-[#0e2847] leading-tight">
                    {lang === 'kr' ? 'BAND 글 간편 가져오기' : 'Easy Import from Naver BAND'}
                  </h3>
                  <p className="text-[11px] font-medium text-[#6b7d91]">
                    {lang === 'kr'
                      ? 'BAND에서 복사한 글·링크와 사진·동영상을 넣으면 자동으로 제목과 본문을 정리해 드립니다'
                      : 'Paste BAND post text/link + attach photos/videos to auto-format into an editorial post'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBandImportOpen(false)}
                className="w-9 h-9 rounded-full bg-[#f4efe3] hover:bg-[#e7decb] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-[#0e2847]" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Step 1: Paste BAND Text + Auto-Extracted Photos */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#0c6b37] mb-1.5">
                  {lang === 'kr'
                    ? '1. BAND 글 + 사진 드래그 복사 후 Ctrl+V 붙여넣기'
                    : '1. Drag-Copy BAND Post (Text + Photos) & Paste Here'}
                </label>
                <textarea
                  rows={6}
                  value={bandRawText}
                  onPaste={handleBandModalPaste}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBandRawText(val);
                    if (!val.trim()) {
                      setBandRichBlocks([]);
                      setBandExtractedImages([]);
                      setBandExtractedVideos([]);
                    }
                  }}
                  placeholder={
                    lang === 'kr'
                      ? 'BAND 웹에서 글과 사진을 통째로 드래그해서 Ctrl+C → 여기에 Ctrl+V 하세요!\n• 글 중간 사진들 → 위치 순서 그대로 자동 추출\n• 첫 줄 → 자동으로 제목\n• band.us / YouTube 링크 → 자동 카드·플레이어 삽입'
                      : 'Drag-select a BAND post (text + photos) and Ctrl+V here!\n• Inline photos -> Auto-extracted in exact order\n• First line -> Title\n• band.us / YouTube URL -> Auto card & video player'
                  }
                  className="w-full px-4 py-3 rounded-2xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#03c75a] focus:outline-none text-sm text-[#0e2847] leading-relaxed"
                />
                {(parsedBandPreview.title ||
                  parsedBandPreview.bandUrl ||
                  parsedBandPreview.videoUrls.length > 0 ||
                  bandExtractedImages.length > 0 ||
                  bandExtractedVideos.length > 0) && (
                  <div className="mt-2 px-3.5 py-2.5 rounded-xl bg-[#eefaf3] border border-[#b7e4c7] text-xs space-y-1.5 text-[#0c6b37]">
                    {parsedBandPreview.title && (
                      <div className="truncate">
                        <strong>{lang === 'kr' ? '자동 추출 제목:' : 'Detected Title:'}</strong>{' '}
                        {parsedBandPreview.title}
                      </div>
                    )}
                    {bandExtractedImages.length > 0 && (
                      <div className="space-y-2 pt-0.5">
                        <div className="font-extrabold">
                          {lang === 'kr'
                            ? `사진 ${bandExtractedImages.length}장 자동 추출됨 (원치 않는 이미지는 X로 제외)`
                            : `${bandExtractedImages.length} photo(s) auto-extracted (click X to exclude)`}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {bandExtractedImages.map((imgUrl, i) => (
                            <div
                              key={`${imgUrl}-${i}`}
                              className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#9fd8b5] bg-white shrink-0"
                            >
                              <img
                                src={imgUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setBandExtractedImages((prev) =>
                                    prev.filter((_, idx) => idx !== i),
                                  )
                                }
                                aria-label="Remove extracted photo"
                                className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/75 hover:bg-[#9b1c22] text-white flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {(parsedBandPreview.bandUrl || bandSourceUrl) && (
                      <div className="truncate flex items-center gap-1">
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <strong>BAND 링크 자동 감지됨</strong>
                      </div>
                    )}
                    {(parsedBandPreview.videoUrls.length > 0 || bandExtractedVideos.length > 0) && (
                      <div>
                        <strong>
                          {lang === 'kr'
                            ? `동영상 링크 ${
                                new Set([...parsedBandPreview.videoUrls, ...bandExtractedVideos]).size
                              }개 자동 감지됨`
                            : `${
                                new Set([...parsedBandPreview.videoUrls, ...bandExtractedVideos]).size
                              } video link(s) detected`}
                        </strong>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Step 2: Optional BAND Original Post Link + Video Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#4b6078] mb-1">
                    {lang === 'kr' ? '2. BAND 원문 링크 (선택)' : '2. BAND Post Link (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={bandSourceUrl}
                    onChange={(e) => setBandSourceUrl(e.target.value)}
                    placeholder={parsedBandPreview.bandUrl || 'https://www.band.us/band/63463772/post/...'}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#03c75a] focus:outline-none text-xs text-[#0e2847]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#4b6078] mb-1">
                    {lang === 'kr' ? '동영상 링크 추가 (YouTube 등 · 선택)' : 'Video URL (YouTube/BAND · Optional)'}
                  </label>
                  <input
                    type="text"
                    value={bandExtraVideoUrl}
                    onChange={(e) => setBandExtraVideoUrl(e.target.value)}
                    placeholder="https://youtu.be/..."
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] focus:outline-none text-xs text-[#0e2847]"
                  />
                </div>
              </div>

              {/* Step 3: Attach Photos & Videos */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-extrabold text-[#4b6078]">
                    {lang === 'kr'
                      ? '3. 저장한 BAND 사진 · 동영상 함께 첨부 (선택)'
                      : '3. Attach Saved BAND Photos & Videos (Optional)'}
                  </label>
                  {bandAttachedFiles.length > 0 && (
                    <span className="text-xs font-extrabold text-[#9b1c22]">
                      {bandAttachedFiles.length}
                      {lang === 'kr' ? '개 선택됨' : ' selected'}
                    </span>
                  )}
                </div>

                <label className="w-full rounded-2xl border-2 border-dashed border-[#d6ccb9] hover:border-[#03c75a] bg-[#faf7f1] hover:bg-[#f2fbf6] px-4 py-5 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors">
                  <UploadCloud className="w-6 h-6 text-[#03c75a]" />
                  <span className="text-xs sm:text-sm font-extrabold text-[#0e2847]">
                    {lang === 'kr'
                      ? '사진(JPG/PNG) 또는 동영상(MP4/MOV · 50MB 이하) 선택'
                      : 'Select Photos (JPG/PNG) or Videos (MP4/MOV · up to 50MB)'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={(e) => {
                      const incoming = Array.from(e.target.files ?? []).filter(
                        (f) => isImageFile(f) || isDirectVideoFile(f),
                      );
                      e.target.value = '';
                      if (incoming.length > 0) {
                        setBandAttachedFiles((prev) => [...prev, ...incoming]);
                      }
                    }}
                    className="hidden"
                  />
                </label>

                {bandAttachedFiles.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {bandAttachedFiles.map((f, i) => (
                      <span
                        key={`${f.name}-${i}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f4efe3] border border-[#dfd5c1] text-xs font-bold text-[#0e2847]"
                      >
                        {isDirectVideoFile(f) ? (
                          <Film className="w-3.5 h-3.5 text-[#9b1c22]" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5 text-[#1b6b4a]" />
                        )}
                        <span className="max-w-[160px] truncate">{f.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setBandAttachedFiles((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="text-[#9b1c22] hover:text-red-800 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setBandImportOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#dfd5c1] bg-white text-xs sm:text-sm font-bold text-[#4b6078] hover:text-[#0e2847] cursor-pointer"
                >
                  {lang === 'kr' ? '취소' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleApplyBandImport}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#03c75a] hover:bg-[#02b150] text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer transition-colors"
                >
                  <ClipboardPaste className="w-4 h-4" />
                  <span>{lang === 'kr' ? '에디터로 가져오기' : 'Import into Editor'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
