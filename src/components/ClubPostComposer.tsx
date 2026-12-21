import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  Heading2,
  ImagePlus,
  Loader2,
  Minus,
  PenLine,
  Plus,
  Quote,
  Send,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import {
  api,
  parseRichPostBlocks,
  serializeRichPostBlocks,
  type BoardPost,
  type Member,
  type PostContentBlock,
} from '../types/api';
import { RichPostContent } from './RichPostContent';

export type ClubPostCategoryKey = 'club_news' | 'round_review' | 'tip' | 'gear_witb' | 'free';

interface ClubPostComposerProps {
  lang: Lang;
  open: boolean;
  currentUser: Member | null;
  editingPost: BoardPost | null;
  initialCategory?: ClubPostCategoryKey;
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
  onPasteImage: (files: File[]) => void;
  placeholder: string;
  minHeightPx?: number;
  className?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
}> = ({
  value,
  onChange,
  onFocus,
  onPasteImage,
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
        const items = Array.from(e.clipboardData?.items ?? []);
        const imageFiles = items
          .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
          .map((item) => item.getAsFile())
          .filter((f): f is File => Boolean(f));
        if (imageFiles.length > 0) {
          e.preventDefault();
          onPasteImage(imageFiles);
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

/**
 * Coalesces consecutive text blocks into a single text block joined by \n\n,
 * so multi-paragraph plain-text posts open cleanly as one flowing editor block
 * while preserving exact image placements between paragraphs.
 */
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
    } else {
      out.push({
        id: makeBlockId(),
        type: 'image',
        existingUrl: b.url,
        previewUrl: b.url,
        caption: b.caption ?? '',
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

  const textareaMapRef = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const toolbarFileInputRef = useRef<HTMLInputElement | null>(null);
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

  // Cleanup all tracked ObjectURLs on unmount
  useEffect(() => {
    return () => {
      revokeAllCreatedUrls();
    };
  }, []);

  // Initialize composer whenever opened or editingPost changes
  useEffect(() => {
    if (!open) {
      revokeAllCreatedUrls();
      return;
    }
    revokeAllCreatedUrls();
    setMode('write');
    setErrorMsg('');
    setUploadProgress(null);
    setDirty(false);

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
    } else {
      setCategory(initialCategory);
      setTitle('');
      const firstId = makeBlockId();
      setBlocks([{ id: firstId, type: 'text', text: '' }]);
      setFocusedBlockId(firstId);
    }
  }, [open, editingPost, initialCategory]);

  // Apply deferred focus & cursor placement cleanly after React commits DOM updates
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

  // Lock background scroll while full-canvas studio is open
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

  // Refs for stable keydown listener (no per-keystroke rebind, safe Korean IME guard)
  const closeRef = useRef(handleRequestClose);
  closeRef.current = handleRequestClose;
  const submitRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Guard Korean/Japanese/Chinese IME composition so Esc/Enter don't misfire mid-character
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        void submitRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!open) return null;

  const photoCount = blocks.filter((b) => b.type === 'image').length;
  const charCount = blocks.reduce((acc, b) => acc + (b.type === 'text' ? b.text.trim().length : 0), 0);

  /**
   * Inserts photos at the exact cursor position if `splitAtCursor` is true and the target block
   * is a focused text block with text both before and after the cursor; otherwise inserts right
   * below `afterIndex` and smoothly focuses the following text block.
   */
  const insertImageFilesAfter = (
    afterIndex: number,
    files: File[],
    splitAtCursor = false,
  ) => {
    const imageFiles = files.filter(isImageFile);
    if (imageFiles.length === 0) {
      setErrorMsg(
        lang === 'kr'
          ? '이미지 파일(JPG, PNG, WEBP, GIF 등)만 삽입할 수 있습니다.'
          : 'Only image files (JPG, PNG, WEBP, GIF) can be inserted.',
      );
      return;
    }
    setErrorMsg('');
    setDirty(true);

    const newImgBlocks: EditorBlock[] = imageFiles.map((file) => ({
      id: makeBlockId(),
      type: 'image',
      file,
      previewUrl: trackObjectUrl(file),
      caption: '',
    }));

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
          ...newImgBlocks,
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
      next.splice(safeIdx + 1, 0, ...newImgBlocks);
      setBlocks(next);
      setFocusedBlockId(nextExisting.id);
      pendingFocusRef.current = { id: nextExisting.id, cursor: 0 };
    } else {
      const trailingId = makeBlockId();
      next.splice(safeIdx + 1, 0, ...newImgBlocks, { id: trailingId, type: 'text', text: '' });
      setBlocks(next);
      setFocusedBlockId(trailingId);
      pendingFocusRef.current = { id: trailingId, cursor: 0 };
    }
  };

  const getActiveInsertIndex = () => {
    if (focusedBlockId) {
      const idx = blocks.findIndex((b) => b.id === focusedBlockId);
      if (idx >= 0) return idx;
    }
    return Math.max(0, blocks.length - 1);
  };

  const handleToolbarImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    insertImageFilesAfter(getActiveInsertIndex(), files, true);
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
    if (removed?.type === 'image' && removed.file) {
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
          ? '제목과 본문(또는 사진)을 입력해 주세요.'
          : 'Please enter a title and write text or add photos.',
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
      const newFilesCount = imageBlocks.filter((b) => b.type === 'image' && b.file).length;
      if (newFilesCount > 0) {
        setUploadProgress({ done: 0, total: newFilesCount });
      }

      const finalBlocks: PostContentBlock[] = [];
      let uploadedIdx = 0;

      for (const blk of blocks) {
        if (blk.type === 'text') {
          if (blk.text.trim()) finalBlocks.push({ type: 'text', text: blk.text.trim() });
        } else if (blk.file) {
          const url = await api.uploadInlineImage(blk.file, perImageDbBudget);
          uploadedIdx += 1;
          setUploadProgress({ done: uploadedIdx, total: newFilesCount });
          // Cache uploaded URL onto this block so retries never re-upload already-succeeded files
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
      return { type: 'image', url: b.previewUrl, caption: b.caption.trim() || undefined };
    })
    .filter((b): b is PostContentBlock => b !== null);

  const selectedCatMeta = CATEGORY_OPTIONS.find((c) => c.id === category) ?? CATEGORY_OPTIONS[0];
  const previewAuthorName = editingPost?.authorName || currentUser?.name || 'OCGB Member';
  const previewDate = editingPost?.publishedAt
    ? new Date(editingPost.publishedAt)
    : new Date();

  return (
    <div
      className="fixed inset-0 h-[100dvh] z-50 bg-[#faf7f1] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={editingPost ? 'Edit Club Post' : 'Write Club Post'}
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          dragDepthRef.current += 1;
          setIsDraggingOver(true);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDragLeave={() => {
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setIsDraggingOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setIsDraggingOver(false);
        const droppedFiles = Array.from(e.dataTransfer.files ?? []);
        if (droppedFiles.length > 0) {
          insertImageFilesAfter(getActiveInsertIndex(), droppedFiles, true);
        }
      }}
    >
      {/* Full-Canvas Drag-and-Drop Overlay */}
      {isDraggingOver && (
        <div className="pointer-events-none fixed inset-4 z-50 rounded-3xl border-2 border-dashed border-[#9b1c22] bg-[#0c2340]/85 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-3">
          <UploadCloud className="w-12 h-12 text-[#e6c98a]" />
          <p className="text-lg sm:text-xl font-extrabold text-center px-4">
            {lang === 'kr'
              ? '여기에 사진을 놓으면 본문에 바로 삽입됩니다'
              : 'Drop photos anywhere to insert into your post'}
          </p>
          <p className="text-xs sm:text-sm text-white/75">
            {lang === 'kr' ? '여러 장을 한꺼번에 끌어다 놓을 수 있습니다' : 'Multiple photos supported'}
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
          <div className="h-5 w-px bg-[#e5decb] hidden md:block" />
          <div className="hidden md:flex items-center gap-2 text-xs font-bold text-[#5a6d82]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#1b6b4a]" />
            <span>
              {editingPost
                ? lang === 'kr'
                  ? '게시글 수정 중'
                  : 'Editing Post'
                : lang === 'kr'
                  ? 'OCGB 에디터 스튜디오'
                  : 'OCGB Editorial Studio'}
            </span>
          </div>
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
          <span className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-[#6b7d91] tabular-nums">
            <span>
              {lang === 'kr' ? `${charCount.toLocaleString()}자` : `${charCount.toLocaleString()} chars`}
            </span>
            <span>&middot;</span>
            <span>{lang === 'kr' ? `사진 ${photoCount}장` : `${photoCount} photo${photoCount === 1 ? '' : 's'}`}</span>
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
                      ? `사진 업로드 (${uploadProgress.done}/${uploadProgress.total})...`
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
              {/* Category Pill Picker (Horizontally scrollable on narrow mobile) */}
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

              {/* Wrapping Auto-Grow Editorial Title (Enter moves smoothly into body) */}
              <div className="pb-4 border-b border-[#efe8d8]">
                <AutoGrowTextarea
                  value={title}
                  minHeightPx={44}
                  onChange={(val) => {
                    setTitle(val.replace(/\r?\n/g, ' '));
                    setDirty(true);
                  }}
                  onFocus={() => {}}
                  onPasteImage={(files) => insertImageFilesAfter(0, files, false)}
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
                    lang === 'kr'
                      ? '제목을 입력하세요...'
                      : 'Enter a compelling title...'
                  }
                  className="w-full resize-none bg-transparent text-2xl sm:text-[32px] font-extrabold text-[#0e2847] placeholder:text-[#b5c0cc] leading-snug tracking-tight focus:outline-none overflow-hidden"
                />
              </div>

              {/* Writing Hint Strip */}
              <div className="mt-3 mb-5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#7c8c9e] font-medium">
                <span>
                  {lang === 'kr'
                    ? '사진은 하단 툴바, 드래그 앤 드롭, 또는 붙여넣기(Ctrl+V)로 커서 위치에 바로 삽입됩니다.'
                    : 'Insert photos at your cursor via the toolbar, drag & drop, or paste (Ctrl/Cmd+V).'}
                </span>
                <span className="hidden sm:inline text-[#98a6b5]">
                  {lang === 'kr' ? '단축키: Ctrl+Enter 게시' : 'Shortcut: Ctrl/Cmd+Enter to publish'}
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
                          {/* Non-overlapping Block Controls (Visible on focus for touch/mobile, hover for desktop) */}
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
                                aria-label={lang === 'kr' ? '문단 위로 이동' : 'Move paragraph up'}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === blocks.length - 1}
                                onClick={() => handleMoveBlock(idx, 1)}
                                className="w-8 h-8 rounded-lg border border-[#e6dfd1] bg-white hover:bg-[#f2ece0] disabled:opacity-30 flex items-center justify-center text-[#354c66] cursor-pointer"
                                title={lang === 'kr' ? '아래로 이동' : 'Move down'}
                                aria-label={lang === 'kr' ? '문단 아래로 이동' : 'Move paragraph down'}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(idx)}
                                className="w-8 h-8 rounded-lg border border-red-200/80 bg-white hover:bg-red-50 text-[#9b1c22] flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '문단 삭제' : 'Remove paragraph'}
                                aria-label={lang === 'kr' ? '문단 삭제' : 'Remove paragraph'}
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
                            onPasteImage={(files) => insertImageFilesAfter(idx, files, true)}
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
                      ) : (
                        <div className="my-4 rounded-2xl border border-[#e5decb] bg-[#faf7f1] overflow-hidden shadow-2xs">
                          <div className="relative bg-[#f4efe4] flex items-center justify-center">
                            <img
                              src={blk.previewUrl}
                              alt={blk.caption || 'Inserted photo'}
                              className="w-full max-h-[480px] object-contain"
                            />
                            {/* Floating Corner Media Controls */}
                            <div className="absolute top-3 right-3 flex items-center gap-1 bg-black/65 backdrop-blur-xs rounded-full p-1 text-white">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveBlock(idx, -1)}
                                className="w-8 h-8 rounded-full hover:bg-white/20 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '위로 이동' : 'Move up'}
                                aria-label={lang === 'kr' ? '사진 위로 이동' : 'Move photo up'}
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === blocks.length - 1}
                                onClick={() => handleMoveBlock(idx, 1)}
                                className="w-8 h-8 rounded-full hover:bg-white/20 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '아래로 이동' : 'Move down'}
                                aria-label={lang === 'kr' ? '사진 아래로 이동' : 'Move photo down'}
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(idx)}
                                className="w-8 h-8 rounded-full hover:bg-[#9b1c22] flex items-center justify-center cursor-pointer"
                                title={lang === 'kr' ? '사진 제거' : 'Remove photo'}
                                aria-label={lang === 'kr' ? '사진 제거' : 'Remove photo'}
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
                      )}

                      {/* Clean Between-Blocks Insertion Hairline (Subtle on hover for middle blocks, visible on last block) */}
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
                          <span>{lang === 'kr' ? '여기에 사진 삽입' : 'Insert photo here'}</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            onChange={(e) => {
                              const files = Array.from(e.target.files ?? []);
                              e.target.value = '';
                              if (files.length > 0) insertImageFilesAfter(idx, files, false);
                            }}
                            className="hidden"
                          />
                        </label>
                        {blk.type === 'image' && (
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

      {/* FLOATING BOTTOM STUDIO TOOLBAR (Visible in Write mode) */}
      {mode === 'write' && (
        <div className="shrink-0 bg-white/95 backdrop-blur-md border-t border-[#e5decb] px-3 sm:px-4 py-2.5 sm:py-3">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => toolbarFileInputRef.current?.click()}
                aria-label={lang === 'kr' ? '사진 삽입' : 'Insert photos'}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0e2847] hover:bg-[#193d68] text-white text-xs font-extrabold cursor-pointer transition-colors shadow-2xs"
              >
                <ImagePlus className="w-4 h-4 text-[#e6c98a]" />
                <span>{lang === 'kr' ? '사진 삽입' : 'Insert Photos'}</span>
              </button>
              <input
                ref={toolbarFileInputRef}
                type="file"
                multiple
                accept="image/*"
                onChange={handleToolbarImagePick}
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
                  ? '원본 해상도 그대로 CDN 저장'
                  : 'Original resolution saved to CDN'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
