import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Heart,
  ImagePlus,
  Images,
  MessageCircle,
  MessageSquare,
  Newspaper,
  PenSquare,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  Star,
  Trash2,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import {
  api,
  countImagesInContent,
  extractPlainTextFromContent,
  parseRichPostBlocks,
  serializeRichPostBlocks,
  type BoardPost,
  type GalleryPhoto,
  type Member,
  type NewsSyncLog,
  type PostContentBlock,
  type ProLeaderboard,
} from '../types/api';
import { GalleryPage } from './GalleryPage';

export type BoardHubSection = 'club' | 'gallery' | 'news' | 'leaderboard';

interface BoardPageProps {
  lang: Lang;
  posts: BoardPost[];
  photos: GalleryPhoto[];
  proLeaderboards: ProLeaderboard[];
  lastNewsSync: NewsSyncLog | null;
  currentUser: Member | null;
  initialSection?: BoardHubSection;
  initialTourKey?: string;
  initialPostId?: string | null;
  initialPhotoId?: string | null;
  onClearInitialPost?: () => void;
  onClearInitialPhoto?: () => void;
  onRefresh: () => Promise<void>;
  onRefreshGallery: () => Promise<void>;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}

type ClubFilterKey = 'all' | 'club_news' | 'reviews_tips' | 'free';

type EditorBlock =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'image'; file?: File; existingUrl?: string; previewUrl: string; caption: string };

const makeBlockId = () => `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

type NewsFilterKey =
  | 'all'
  | 'general'
  | 'equipment'
  | 'pga'
  | 'lpga'
  | 'klpga'
  | 'kpga'
  | 'dp_world';

const NEWS_TAG_META: Record<string, { en: string; kr: string; badgeClass: string }> = {
  general: { en: 'General', kr: '일반 뉴스', badgeClass: 'bg-[#0e2847] text-white' },
  equipment: { en: 'Equipment', kr: '장비 뉴스', badgeClass: 'bg-[#9b1c22] text-white' },
  leaderboard: { en: 'Tour', kr: '투어 소식', badgeClass: 'bg-[#b48a3e] text-white' },
  pga: { en: 'PGA', kr: 'PGA', badgeClass: 'bg-[#123c73] text-white' },
  lpga: { en: 'LPGA', kr: 'LPGA', badgeClass: 'bg-[#7c2d6e] text-white' },
  klpga: { en: 'KLPGA', kr: 'KLPGA', badgeClass: 'bg-[#b8326a] text-white' },
  kpga: { en: 'KPGA', kr: 'KPGA', badgeClass: 'bg-[#1d5b4c] text-white' },
  dp_world: { en: 'DP World', kr: '유러피안', badgeClass: 'bg-[#2c4a6b] text-white' },
};

const PAGE_SIZE = 15;

export const BoardPage: React.FC<BoardPageProps> = ({
  lang,
  posts,
  photos,
  proLeaderboards,
  lastNewsSync,
  currentUser,
  initialSection = 'club',
  initialTourKey = 'pga',
  initialPostId = null,
  initialPhotoId = null,
  onClearInitialPost,
  onClearInitialPhoto,
  onRefresh,
  onRefreshGallery,
  onRequireLogin,
  onNotify,
}) => {
  const tr = TRANSLATIONS[lang];
  const [hubTab, setHubTab] = useState<'club' | 'gallery' | 'golf_news'>(
    initialSection === 'gallery'
      ? 'gallery'
      : initialSection === 'news' || initialSection === 'leaderboard'
        ? 'golf_news'
        : 'club',
  );
  const [golfNewsSubTab, setGolfNewsSubTab] = useState<'news' | 'leaderboard'>(
    initialSection === 'leaderboard' ? 'leaderboard' : 'news',
  );
  const [clubFilter, setClubFilter] = useState<ClubFilterKey>('all');
  const [clubQuery, setClubQuery] = useState('');
  const [filter, setFilter] = useState<NewsFilterKey>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | 'kr' | 'en'>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [activeTourKey, setActiveTourKey] = useState<string>(initialTourKey || 'pga');
  const [scheduleFilter, setScheduleFilter] = useState<'upcoming' | 'majors' | 'all'>('all');
  const [activePostId, setActivePostId] = useState<string | null>(initialPostId);
  const [writeOpen, setWriteOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  // Rich Block Post Editor state (text + inline photos anywhere between paragraphs!)
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [newCat, setNewCat] = useState('round_review');
  const [newTitle, setNewTitle] = useState('');
  const [editorBlocks, setEditorBlocks] = useState<EditorBlock[]>([
    { id: makeBlockId(), type: 'text', text: '' },
  ]);
  const [publishing, setPublishing] = useState(false);
  const [publishErr, setPublishErr] = useState('');

  useEffect(() => {
    if (initialSection === 'gallery') {
      setHubTab('gallery');
    } else if (initialSection === 'news') {
      setHubTab('golf_news');
      setGolfNewsSubTab('news');
    } else if (initialSection === 'leaderboard') {
      setHubTab('golf_news');
      setGolfNewsSubTab('leaderboard');
    } else {
      setHubTab('club');
    }
  }, [initialSection]);

  useEffect(() => {
    if (initialTourKey) setActiveTourKey(initialTourKey);
  }, [initialTourKey]);

  useEffect(() => {
    if (initialPostId) {
      setActivePostId(initialPostId);
      const found = posts.find((p) => p.id === initialPostId);
      if (found && !found.isAutoNews) {
        setHubTab('club');
      } else {
        setHubTab('golf_news');
        setGolfNewsSubTab('news');
      }
      onClearInitialPost?.();
    }
  }, [initialPostId, posts, onClearInitialPost]);

  useEffect(() => {
    if (initialPhotoId) {
      setHubTab('gallery');
    }
  }, [initialPhotoId]);

  useEffect(() => {
    setPage(1);
  }, [filter, regionFilter, query]);

  const clubPosts = useMemo(() => posts.filter((p) => !p.isAutoNews), [posts]);
  const autoNewsPosts = useMemo(() => posts.filter((p) => p.isAutoNews), [posts]);

  const visibleClubPosts = useMemo(() => {
    return clubPosts.filter((p) => {
      let okCat = true;
      if (clubFilter === 'club_news') {
        okCat = p.category === 'notice' || p.category === 'club_news';
      } else if (clubFilter === 'reviews_tips') {
        okCat =
          p.category === 'round_review' || p.category === 'tip' || p.category === 'gear_witb';
      } else if (clubFilter === 'free') {
        okCat = p.category === 'free';
      }
      const q = clubQuery.trim().toLowerCase();
      const plain = extractPlainTextFromContent(p.content).toLowerCase();
      const okQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        plain.includes(q) ||
        p.authorName.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [clubPosts, clubFilter, clubQuery]);

  const filterTabs: { id: NewsFilterKey; labelEn: string; labelKr: string }[] = [
    { id: 'all', labelEn: 'All', labelKr: '전체' },
    { id: 'general', labelEn: 'General News', labelKr: '일반 뉴스' },
    { id: 'equipment', labelEn: 'Equipment', labelKr: '장비 뉴스' },
    { id: 'pga', labelEn: 'PGA', labelKr: 'PGA' },
    { id: 'lpga', labelEn: 'LPGA', labelKr: 'LPGA' },
    { id: 'klpga', labelEn: 'KLPGA', labelKr: 'KLPGA' },
    { id: 'kpga', labelEn: 'KPGA', labelKr: 'KPGA' },
    { id: 'dp_world', labelEn: 'DP World (EU)', labelKr: '유러피안 투어' },
  ];

  const visiblePosts = useMemo(() => {
    return autoNewsPosts.filter((p) => {
      let okTab = true;
      if (filter !== 'all') {
        okTab = (p.newsTag || 'general') === filter;
      }

      let okRegion = true;
      if (regionFilter !== 'all') {
        okRegion = (p.newsLang || 'en') === regionFilter;
      }

      const q = query.trim().toLowerCase();
      const okQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        (p.sourceName ?? '').toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q);
      return okTab && okRegion && okQ;
    });
  }, [autoNewsPosts, filter, regionFilter, query]);

  const totalPages = Math.max(1, Math.ceil(visiblePosts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedPosts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return visiblePosts.slice(start, start + PAGE_SIZE);
  }, [visiblePosts, safePage]);

  const selectedLeaderboard = useMemo(() => {
    return (
      proLeaderboards.find((lb) => lb.tourKey === activeTourKey) ??
      proLeaderboards.find((lb) => lb.leaders.length > 0) ??
      proLeaderboards[0] ??
      null
    );
  }, [proLeaderboards, activeTourKey]);

  const relatedTourNews = useMemo(() => {
    const key = selectedLeaderboard?.tourKey ?? activeTourKey;
    return posts
      .filter((p) => p.isAutoNews && (p.newsTag || 'general') === key)
      .slice(0, 6);
  }, [posts, selectedLeaderboard, activeTourKey]);

  const filteredTourSchedule = useMemo(() => {
    const items = selectedLeaderboard?.schedule ?? [];
    if (scheduleFilter === 'upcoming') {
      return items.filter((s) => s.status === 'upcoming' || s.status === 'live');
    }
    if (scheduleFilter === 'majors') {
      return items.filter((s) => s.isMajor);
    }
    return items;
  }, [selectedLeaderboard, scheduleFilter]);

  const formatScheduleRange = (start: string, end: string) => {
    try {
      const s = new Date(`${start}T12:00:00Z`);
      const e = new Date(`${end}T12:00:00Z`);
      const loc = lang === 'kr' ? 'ko-KR' : 'en-US';
      const sStr = s.toLocaleDateString(loc, { month: 'short', day: 'numeric' });
      const eStr = e.toLocaleDateString(loc, { month: 'short', day: 'numeric' });
      return sStr === eStr ? sStr : `${sStr} – ${eStr}`;
    } catch {
      return start;
    }
  };

  const activePost = posts.find((p) => p.id === activePostId) ?? null;

  const handleOpenPost = async (post: BoardPost) => {
    setActivePostId(post.id);
    try {
      await api.incrementPostView(post.id);
    } catch {
      // ignore view count errors
    }
  };

  const handleSyncNews = async () => {
    setSyncing(true);
    try {
      const res = await api.syncGolfNews();
      await onRefresh();
      onNotify(
        lang === 'kr'
          ? `한국·미국 골프 뉴스 및 리더보드 업데이트 완료! (${res.addedCount}건 신규)`
          : `KR/US Golf News & Leaderboards synced! (${res.addedCount} new articles)`,
      );
    } catch {
      onNotify(lang === 'kr' ? '뉴스 동기화 중 오류가 발생했습니다.' : 'News sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    await api.toggleBoardLike(postId);
    await onRefresh();
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !commentText.trim()) return;
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    await api.addBoardComment(activePost.id, commentText.trim());
    setCommentText('');
    await onRefresh();
  };

  const resetEditor = () => {
    editorBlocks.forEach((b) => {
      if (b.type === 'image' && b.file) URL.revokeObjectURL(b.previewUrl);
    });
    setEditingPostId(null);
    setNewTitle('');
    setPublishErr('');
    setEditorBlocks([{ id: makeBlockId(), type: 'text', text: '' }]);
  };

  const openNewPostModal = () => {
    resetEditor();
    setNewCat('round_review');
    setWriteOpen(true);
  };

  const openEditPostModal = (post: BoardPost) => {
    resetEditor();
    setEditingPostId(post.id);
    setNewCat(post.category === 'notice' ? 'club_news' : post.category || 'free');
    setNewTitle(post.title);
    const parsed = parseRichPostBlocks(post.content);
    const mapped: EditorBlock[] =
      parsed.length > 0
        ? parsed.map((b) =>
            b.type === 'text'
              ? { id: makeBlockId(), type: 'text', text: b.text }
              : {
                  id: makeBlockId(),
                  type: 'image',
                  existingUrl: b.url,
                  previewUrl: b.url,
                  caption: b.caption ?? '',
                },
          )
        : [{ id: makeBlockId(), type: 'text', text: '' }];
    setEditorBlocks(mapped);
    setActivePostId(null);
    setWriteOpen(true);
  };

  const handleInsertPhotosAfter = (
    afterIndex: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setPublishErr('');
    const newImgBlocks: EditorBlock[] = files.map((file) => ({
      id: makeBlockId(),
      type: 'image',
      file,
      previewUrl: URL.createObjectURL(file),
      caption: '',
    }));
    setEditorBlocks((prev) => {
      const next = [...prev];
      const trailingNeedsText =
        afterIndex >= prev.length - 1 || prev[afterIndex + 1]?.type !== 'text';
      const toInsert: EditorBlock[] = trailingNeedsText
        ? [...newImgBlocks, { id: makeBlockId(), type: 'text', text: '' }]
        : newImgBlocks;
      next.splice(afterIndex + 1, 0, ...toInsert);
      return next;
    });
  };

  const handleAddTextBlockAfter = (afterIndex: number) => {
    setEditorBlocks((prev) => {
      const next = [...prev];
      next.splice(afterIndex + 1, 0, { id: makeBlockId(), type: 'text', text: '' });
      return next;
    });
  };

  const handleMoveBlock = (idx: number, dir: -1 | 1) => {
    setEditorBlocks((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleRemoveBlock = (idx: number) => {
    setEditorBlocks((prev) => {
      const removed = prev[idx];
      if (removed?.type === 'image' && removed.file) URL.revokeObjectURL(removed.previewUrl);
      const next = prev.filter((_, i) => i !== idx);
      return next.length > 0 ? next : [{ id: makeBlockId(), type: 'text', text: '' }];
    });
  };

  const handleDeletePost = async (post: BoardPost) => {
    if (!currentUser || !post.canDelete) return;
    const ok = window.confirm(
      lang === 'kr'
        ? `"${post.title}" 게시글을 삭제하시겠습니까?`
        : `Delete "${post.title}" permanently?`,
    );
    if (!ok) return;
    setDeletingPostId(post.id);
    try {
      await api.deleteBoardPost(post.id);
      setActivePostId(null);
      await onRefresh();
      onNotify(lang === 'kr' ? '게시글이 삭제되었습니다.' : 'Post deleted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete post.');
    } finally {
      setDeletingPostId(null);
    }
  };

  const openOriginalImage = (src: string) => {
    if (!src) return;
    if (src.startsWith('data:')) {
      try {
        const [header, b64] = src.split(',');
        const mimeMatch = header.match(/data:([^;]+)/);
        const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
        return;
      } catch {
        // fallback below
      }
    }
    window.open(src, '_blank', 'noopener,noreferrer');
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasContent = editorBlocks.some((b) =>
      b.type === 'text' ? b.text.trim().length > 0 : true,
    );
    if (!newTitle.trim() || !hasContent) {
      setPublishErr(
        lang === 'kr'
          ? '제목과 본문(또는 사진)을 입력해 주세요.'
          : 'Please add a title and text or photos.',
      );
      return;
    }
    setPublishing(true);
    setPublishErr('');
    try {
      const imageBlockCount = editorBlocks.filter((b) => b.type === 'image').length;
      const perImageDbBudget = Math.max(
        260_000,
        Math.floor(2_000_000 / Math.max(1, imageBlockCount)),
      );
      const finalBlocks: PostContentBlock[] = [];
      for (const blk of editorBlocks) {
        if (blk.type === 'text') {
          if (blk.text.trim()) finalBlocks.push({ type: 'text', text: blk.text.trim() });
        } else if (blk.file) {
          const url = await api.uploadInlineImage(blk.file, perImageDbBudget);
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
      if (editingPostId) {
        await api.updateBoardPost(editingPostId, {
          category: newCat,
          title: newTitle.trim(),
          content: serialized,
        });
        resetEditor();
        setWriteOpen(false);
        await onRefresh();
        onNotify(lang === 'kr' ? '게시글이 수정되었습니다!' : 'Post updated!');
      } else {
        await api.createBoardPost({
          category: newCat,
          title: newTitle.trim(),
          content: serialized,
        });
        resetEditor();
        setWriteOpen(false);
        setHubTab('club');
        await onRefresh();
        onNotify(lang === 'kr' ? '게시글이 등록되었습니다!' : 'Post published!');
      }
    } catch (err) {
      setPublishErr(err instanceof Error ? err.message : 'Failed to publish post.');
    } finally {
      setPublishing(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(lang === 'kr' ? 'ko-KR' : 'en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return iso.slice(0, 10);
    }
  };

  const formatCompactDate = (iso: string) => {
    try {
      const d = new Date(iso);
      const yy = String(d.getFullYear()).slice(2);
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yy}.${mm}.${dd}`;
    } catch {
      return iso.slice(2, 10);
    }
  };

  const getTagBadge = (post: BoardPost) => {
    if (post.isAutoNews) {
      const meta = NEWS_TAG_META[post.newsTag || 'general'] ?? NEWS_TAG_META.general;
      return { label: lang === 'kr' ? meta.kr : meta.en, cls: meta.badgeClass };
    }
    if (post.category === 'club_news' || post.category === 'notice') {
      return {
        label: lang === 'kr' ? '동호회 뉴스' : 'Club News',
        cls: 'bg-[#9b1c22] text-white',
      };
    }
    if (post.category === 'tip') {
      return {
        label: lang === 'kr' ? '골프 팁' : 'Golf Tip',
        cls: 'bg-[#1b6b4a] text-white',
      };
    }
    if (post.category === 'round_review') {
      return {
        label: lang === 'kr' ? '라운드 후기' : 'Round Review',
        cls: 'bg-[#123c73] text-white',
      };
    }
    if (post.category === 'gear_witb') {
      return {
        label: lang === 'kr' ? '장비 · WITB' : 'Gear & WITB',
        cls: 'bg-[#7a4b1d] text-white',
      };
    }
    const catLabel =
      tr.board.categories[post.category as keyof typeof tr.board.categories] ??
      (lang === 'kr' ? '자유' : 'Free');
    return { label: catLabel, cls: 'bg-[#0e2847]/12 text-[#0e2847]' };
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {lang === 'kr' ? 'OCGB 게시판 · 커뮤니티' : 'OCGB Community Board'}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
            {lang === 'kr'
              ? '동호회 뉴스·라운드 후기·골프 팁 게시판(글 중간 사진 자유 삽입), 포토 갤러리(다중 사진 업로드), 일간 골프 뉴스 & 프로 투어 리더보드를 한곳에서 이용하세요.'
              : 'Club news, round reviews & golf tips with inline photos, multi-photo gallery, plus daily KR/US golf news and pro tour leaderboards.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hubTab === 'club' && (
            <button
              type="button"
              onClick={() => (currentUser ? openNewPostModal() : onRequireLogin())}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              <PenSquare className="w-4 h-4" />
              <span>{lang === 'kr' ? '글쓰기 (사진 첨부)' : 'Write Post (with Photos)'}</span>
            </button>
          )}
          {hubTab === 'golf_news' && (
            <button
              type="button"
              onClick={handleSyncNews}
              disabled={syncing}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#0e2847] bg-white hover:bg-[#0e2847] hover:text-white text-[#0e2847] text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? tr.board.syncing : tr.board.syncNews}</span>
            </button>
          )}
        </div>
      </div>

      {/* PRIMARY 3-TAB HUB: 1. 동호회 게시판 (뉴스·후기·팁·자유) | 2. 사진 갤러리 | 3. 골프 뉴스·투어 */}
      <div className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setHubTab('club')}
          className={`min-h-[54px] px-4 py-3 rounded-xl border-2 flex items-center justify-center gap-2.5 font-extrabold text-sm sm:text-[15px] transition-all cursor-pointer ${
            hubTab === 'club'
              ? 'bg-[#0c2340] text-white border-[#0c2340] shadow-md'
              : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#0e2847]'
          }`}
        >
          <MessageSquare
            className={`w-5 h-5 shrink-0 ${
              hubTab === 'club' ? 'text-[#e6c98a]' : 'text-[#9b1c22]'
            }`}
          />
          <span>{lang === 'kr' ? '동호회 게시판' : 'Club Board'}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
              hubTab === 'club'
                ? 'bg-white/15 text-[#e6c98a]'
                : 'bg-[#0e2847]/10 text-[#0e2847]'
            }`}
          >
            {clubPosts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setHubTab('gallery')}
          className={`min-h-[54px] px-4 py-3 rounded-xl border-2 flex items-center justify-center gap-2.5 font-extrabold text-sm sm:text-[15px] transition-all cursor-pointer ${
            hubTab === 'gallery'
              ? 'bg-[#9b1c22] text-white border-[#9b1c22] shadow-md'
              : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#9b1c22]'
          }`}
        >
          <Camera
            className={`w-5 h-5 shrink-0 ${
              hubTab === 'gallery' ? 'text-[#f5dda4]' : 'text-[#9b1c22]'
            }`}
          />
          <span>{lang === 'kr' ? '사진 갤러리' : 'Photo Gallery'}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
              hubTab === 'gallery'
                ? 'bg-white/20 text-white'
                : 'bg-[#9b1c22]/10 text-[#9b1c22]'
            }`}
          >
            {photos.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setHubTab('golf_news')}
          className={`min-h-[54px] px-4 py-3 rounded-xl border-2 flex items-center justify-center gap-2.5 font-extrabold text-sm sm:text-[15px] transition-all cursor-pointer ${
            hubTab === 'golf_news'
              ? 'bg-[#124d36] text-white border-[#124d36] shadow-md'
              : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#124d36]'
          }`}
        >
          <Newspaper
            className={`w-5 h-5 shrink-0 ${
              hubTab === 'golf_news' ? 'text-[#f5dda4]' : 'text-[#1b6b4a]'
            }`}
          />
          <span>{lang === 'kr' ? '골프 뉴스 · 투어' : 'Golf News & Tour'}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
              hubTab === 'golf_news'
                ? 'bg-white/20 text-white'
                : 'bg-[#1b6b4a]/10 text-[#124d36]'
            }`}
          >
            {autoNewsPosts.length}
          </span>
        </button>
      </div>

      {/* =====================================================================
          HUB TAB 1: OCGB 동호회 게시판 (동호회 뉴스 · 후기/팁 · 자유)
         ===================================================================== */}
      {hubTab === 'club' && (
        <div className="space-y-5">
          {/* Category Filter + Search Bar */}
          <div className="ocgb-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', kr: '전체', en: 'All' },
                  { id: 'club_news', kr: '동호회 뉴스 · 공지', en: 'Club News' },
                  { id: 'reviews_tips', kr: '후기 · 골프 팁', en: 'Reviews & Tips' },
                  { id: 'free', kr: '자유', en: 'Free' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setClubFilter(tab.id)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                    clubFilter === tab.id
                      ? tab.id === 'club_news'
                        ? 'bg-[#9b1c22] text-white'
                        : 'bg-[#0e2847] text-white'
                      : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
                  }`}
                >
                  {lang === 'kr' ? tab.kr : tab.en}
                </button>
              ))}
            </div>

            <div className="relative sm:w-64">
              <Search className="w-4 h-4 text-[#5a6d82] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clubQuery}
                onChange={(e) => setClubQuery(e.target.value)}
                placeholder={lang === 'kr' ? '제목, 내용, 작성자 검색...' : 'Search club posts...'}
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
              />
            </div>
          </div>

          {visibleClubPosts.length === 0 ? (
            <div className="ocgb-card rounded-[11px] py-16 px-6 text-center space-y-3">
              <MessageSquare className="w-10 h-10 text-[#9aa8b8] mx-auto" />
              <p className="text-sm font-bold text-[#0e2847]">
                {lang === 'kr'
                  ? '아직 등록된 게시글이 없습니다. 첫 번째 동호회 뉴스·후기·팁을 작성해 보세요!'
                  : 'No club posts yet. Be the first to share club news, round reviews, or golf tips!'}
              </p>
              <button
                type="button"
                onClick={() => (currentUser ? openNewPostModal() : onRequireLogin())}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs font-extrabold cursor-pointer"
              >
                <PenSquare className="w-4 h-4" />
                <span>{lang === 'kr' ? '첫 글 작성하기' : 'Write First Post'}</span>
              </button>
            </div>
          ) : (
            <div className="ocgb-card rounded-[11px] overflow-hidden">
              {/* Desktop Header */}
              <div className="hidden md:grid md:grid-cols-[56px_124px_1fr_140px_90px_90px] items-center bg-[#0c2340] text-white/90 text-[11px] font-extrabold tracking-wider uppercase px-4 py-3">
                <span className="text-center">{lang === 'kr' ? '번호' : 'NO'}</span>
                <span className="text-center">{lang === 'kr' ? '분류' : 'CATEGORY'}</span>
                <span className="pl-2">{lang === 'kr' ? '제목' : 'TITLE'}</span>
                <span>{lang === 'kr' ? '작성자' : 'AUTHOR'}</span>
                <span className="text-center">{lang === 'kr' ? '등록일' : 'DATE'}</span>
                <span className="text-right pr-1">{lang === 'kr' ? '반응' : 'STATS'}</span>
              </div>

              <div className="divide-y divide-[#ebe4d5]">
                {visibleClubPosts.map((post, idx) => {
                  const badge = getTagBadge(post);
                  const photoCount = countImagesInContent(post.content);
                  const rowNo = visibleClubPosts.length - idx;
                  return (
                    <div
                      key={post.id}
                      onClick={() => handleOpenPost(post)}
                      className="group hover:bg-[#f5efe2]/85 transition-colors cursor-pointer"
                    >
                      {/* Desktop Row */}
                      <div className="hidden md:grid md:grid-cols-[56px_124px_1fr_140px_90px_90px] items-center px-4 py-3.5 text-sm">
                        <span className="text-center text-xs font-bold text-[#687b90] tabular-nums">
                          {post.isPinned ? (
                            <Pin className="w-3.5 h-3.5 text-[#9b1c22] mx-auto" />
                          ) : (
                            rowNo
                          )}
                        </span>
                        <div className="flex justify-center">
                          <span
                            className={`px-2.5 py-0.5 rounded text-[10.5px] font-extrabold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="pl-2 pr-3 flex items-center gap-2 min-w-0">
                          <span className="font-bold text-[#0e2847] group-hover:text-[#9b1c22] truncate">
                            {post.title}
                          </span>
                          {photoCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#0e2847]/10 text-[#0e2847] text-[10px] font-extrabold shrink-0">
                              <Images className="w-3 h-3 text-[#9b1c22]" />
                              <span>{photoCount}</span>
                            </span>
                          )}
                          {post.comments.length > 0 && (
                            <span className="text-xs font-extrabold text-[#9b1c22] shrink-0">
                              [{post.comments.length}]
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold text-[#354c66] truncate">
                          {post.authorName}
                        </span>
                        <span className="text-center text-xs font-semibold text-[#687b90] tabular-nums">
                          {formatCompactDate(post.publishedAt)}
                        </span>
                        <div className="flex items-center justify-end gap-2.5 text-xs font-bold text-[#52677d] pr-1">
                          <span className="inline-flex items-center gap-1">
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                post.likedByMe ? 'fill-[#9b1c22] text-[#9b1c22]' : ''
                              }`}
                            />
                            {post.likesCount}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageCircle className="w-3.5 h-3.5" />
                            {post.comments.length}
                          </span>
                        </div>
                      </div>

                      {/* Mobile Card Row */}
                      <div className="md:hidden px-4 py-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            {photoCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#0e2847]/10 text-[#0e2847] text-[10px] font-extrabold">
                                <Images className="w-3 h-3 text-[#9b1c22]" />
                                <span>{photoCount}</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-[#687b90]">
                            {formatCompactDate(post.publishedAt)}
                          </span>
                        </div>
                        <div className="text-[15px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] leading-snug">
                          {post.title}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#5c7086] font-semibold">
                          <span>{post.authorName}</span>
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Heart className="w-3 h-3" /> {post.likesCount}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MessageCircle className="w-3 h-3" /> {post.comments.length}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          HUB TAB 2: 사진 갤러리 (EMBEDDED MULTI-PHOTO GALLERY)
         ===================================================================== */}
      {hubTab === 'gallery' && (
        <GalleryPage
          lang={lang}
          photos={photos}
          currentUser={currentUser}
          embedded
          initialPhotoId={initialPhotoId}
          onClearInitialPhoto={onClearInitialPhoto}
          onRefresh={onRefreshGallery}
          onRequireLogin={onRequireLogin}
          onNotify={onNotify}
        />
      )}

      {/* =====================================================================
          HUB TAB 3: 일간 골프 뉴스 & 프로 투어 리더보드
         ===================================================================== */}
      {hubTab === 'golf_news' && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGolfNewsSubTab('news')}
            className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              golfNewsSubTab === 'news'
                ? 'bg-[#0c2340] text-white shadow-xs'
                : 'bg-white border border-[#d6ccb9] text-[#0e2847] hover:border-[#0e2847]'
            }`}
          >
            <Newspaper className="w-4 h-4 text-[#e6c98a]" />
            <span>{lang === 'kr' ? '일간 골프 뉴스' : 'Daily Golf News'}</span>
          </button>
          <button
            type="button"
            onClick={() => setGolfNewsSubTab('leaderboard')}
            className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              golfNewsSubTab === 'leaderboard'
                ? 'bg-[#9b1c22] text-white shadow-xs'
                : 'bg-white border border-[#d6ccb9] text-[#0e2847] hover:border-[#9b1c22]'
            }`}
          >
            <Trophy className="w-4 h-4 text-[#f5dda4]" />
            <span>{lang === 'kr' ? '프로 투어 리더보드 · 일정' : 'Tour Leaderboard & Schedule'}</span>
          </button>
        </div>
      )}

      {hubTab === 'golf_news' && golfNewsSubTab === 'news' && (
        <>
          {/* Auto-News Sources & Schedule Strip */}
          <div className="mb-3 rounded-xl bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 font-bold flex-wrap">
              <Newspaper className="w-4 h-4 text-[#e6c98a] shrink-0" />
              <span>{tr.board.autoScheduleBadge}</span>
              <span className="hidden md:inline text-white/40">|</span>
              <span className="hidden md:inline text-white/80 font-medium">
                다음 골프 뉴스 · 골프다이제스트 · 골프타임즈 · 골프저널 &bull; MyGolfSpy · GolfWRX WITB · Yahoo Sports · Golf Monthly · ESPN
              </span>
            </div>
            {lastNewsSync && (
              <div className="flex items-center gap-1.5 text-[#e6c98a] font-semibold">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {lang === 'kr' ? '최근 수집:' : 'Last sync:'}{' '}
                  {new Date(lastNewsSync.ran_at).toLocaleString(lang === 'kr' ? 'ko-KR' : 'en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            )}
          </div>

          {/* Direct External Golf News Portals Bar */}
          <div className="mb-5 rounded-xl bg-white border border-[#e3dac9] px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-extrabold text-[#5a6d82] uppercase tracking-wider text-[11px] mr-1">
              {lang === 'kr' ? '골프 포털 바로가기:' : 'GOLF PORTALS:'}
            </span>
            {[
              {
                labelKr: '다음 골프 뉴스',
                labelEn: 'Daum Golf News',
                href: 'https://sports.daum.net/golf/news',
                cls: 'bg-[#fff7e6] border-[#e6c27a] text-[#8a5a00] hover:bg-[#ffefc7]',
              },
              {
                labelKr: '네이버 골프',
                labelEn: 'Naver Golf',
                href: 'https://sports.news.naver.com/golf/index',
                cls: 'bg-[#eefaf3] border-[#a9dec0] text-[#116b3b] hover:bg-[#dcf4e6]',
              },
              {
                labelKr: 'MyGolfSpy (장비)',
                labelEn: 'MyGolfSpy (Gear)',
                href: 'https://mygolfspy.com/',
                cls: 'bg-[#f4f6fa] border-[#c8d4e3] text-[#0e2847] hover:bg-[#e7edf5]',
              },
              {
                labelKr: 'GolfWRX (프로 WITB)',
                labelEn: 'GolfWRX (Pro WITB)',
                href: 'https://www.golfwrx.com/category/whats-in-the-bag/',
                cls: 'bg-[#fdf2f2] border-[#e6bcbc] text-[#9b1c22] hover:bg-[#fae2e2]',
              },
            ].map((portal) => (
              <a
                key={portal.href}
                href={portal.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-extrabold transition-colors ${portal.cls}`}
              >
                <span>{lang === 'kr' ? portal.labelKr : portal.labelEn}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ))}
          </div>

          {/* Category Filter Tabs + Region Filter + Search */}
          <div className="ocgb-card rounded-xl p-4 mb-5 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {filterTabs.map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                      isActive
                        ? tab.id === 'equipment'
                          ? 'bg-[#9b1c22] text-white'
                          : 'bg-[#0e2847] text-white'
                        : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
                    }`}
                  >
                    {lang === 'kr' ? tab.labelKr : tab.labelEn}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#eee7d8]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#5a6d82]">
                  <Globe className="w-3.5 h-3.5" />
                  {lang === 'kr' ? '언어/지역:' : 'Region:'}
                </span>
                {(
                  [
                    { id: 'all', label: lang === 'kr' ? '전체 (한+미)' : 'All (KR + US)' },
                    { id: 'kr', label: lang === 'kr' ? '한국 골프뉴스' : 'Korea (KR)' },
                    { id: 'en', label: lang === 'kr' ? '미국·해외 뉴스' : 'US / Global' },
                  ] as const
                ).map((rg) => (
                  <button
                    key={rg.id}
                    type="button"
                    onClick={() => setRegionFilter(rg.id)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                      regionFilter === rg.id
                        ? 'bg-[#0e2847]/12 text-[#0e2847] border border-[#0e2847]/40'
                        : 'bg-white text-[#55677d] border border-[#e2d9c8] hover:border-[#0e2847]'
                    }`}
                  >
                    {rg.label}
                  </button>
                ))}
              </div>

              <div className="relative sm:w-72">
                <Search className="w-4 h-4 text-[#5a6d82] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    lang === 'kr'
                      ? '기사 제목, 출처, 장비명 검색...'
                      : 'Search title, source, PGA, KLPGA...'
                  }
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                />
              </div>
            </div>
          </div>

          {/* BULLETIN BOARD TABLE / LIST (게시판 형식) */}
          {visiblePosts.length === 0 ? (
            <div className="ocgb-card rounded-xl p-12 text-center text-[#55677d] font-semibold">
              {tr.board.noPosts}
            </div>
          ) : (
            <div className="ocgb-card rounded-[11px] overflow-hidden">
              {/* Desktop Bulletin Header */}
              <div className="hidden md:grid md:grid-cols-[56px_112px_1fr_145px_86px_86px] items-center bg-[#0c2340] text-white/90 text-[11px] font-extrabold tracking-wider uppercase px-4 py-3">
                <span className="text-center">{lang === 'kr' ? '번호' : 'NO'}</span>
                <span className="text-center">{lang === 'kr' ? '분류' : 'CATEGORY'}</span>
                <span className="pl-2">{lang === 'kr' ? '제목 (클릭 시 바로 읽기)' : 'TITLE (CLICK TO READ)'}</span>
                <span>{lang === 'kr' ? '출처 / 작성자' : 'SOURCE'}</span>
                <span className="text-center">{lang === 'kr' ? '등록일' : 'DATE'}</span>
                <span className="text-right pr-1">{lang === 'kr' ? '반응' : 'STATS'}</span>
              </div>

              {/* Bulletin Rows */}
              <div className="divide-y divide-[#ebe4d5]">
                {pagedPosts.map((post, idx) => {
                  const badge = getTagBadge(post);
                  const rowNo = visiblePosts.length - ((safePage - 1) * PAGE_SIZE + idx);
                  return (
                    <div
                      key={post.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenPost(post)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void handleOpenPost(post);
                        }
                      }}
                      className={`group cursor-pointer transition-colors hover:bg-[#f5efe2]/90 ${
                        post.isPinned ? 'bg-[#fbf4e9]/85' : 'bg-white'
                      }`}
                    >
                      {/* Desktop Row */}
                      <div className="hidden md:grid md:grid-cols-[56px_112px_1fr_145px_86px_86px] items-center px-4 py-3.5 gap-2">
                        <div className="text-center">
                          {post.isPinned ? (
                            <span className="inline-flex items-center justify-center gap-0.5 px-1.5 py-0.5 rounded bg-[#9b1c22] text-white text-[10px] font-extrabold">
                              <Pin className="w-2.5 h-2.5" />
                              {lang === 'kr' ? '공지' : 'PIN'}
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-[#6c7f94] tabular-nums">
                              {rowNo}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap ${badge.cls}`}
                          >
                            {post.newsTag === 'equipment' && <Wrench className="w-2.5 h-2.5" />}
                            {badge.label}
                          </span>
                        </div>

                        <div className="min-w-0 pl-2 pr-3">
                          <div className="flex items-center gap-2">
                            {post.isAutoNews && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold shrink-0 ${
                                  post.newsLang === 'kr'
                                    ? 'bg-[#e8eef7] text-[#123c73]'
                                    : 'bg-[#f4ebe0] text-[#7a4b1d]'
                                }`}
                              >
                                {post.newsLang === 'kr' ? 'KR' : 'US'}
                              </span>
                            )}
                            <span className="text-[14.5px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] truncate transition-colors">
                              {post.title}
                            </span>
                            {post.comments.length > 0 && (
                              <span className="text-[11px] font-extrabold text-[#9b1c22] shrink-0">
                                [{post.comments.length}]
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-xs font-semibold text-[#475e77] truncate">
                          {post.sourceName || post.authorName}
                        </div>

                        <div className="text-center text-xs font-semibold text-[#687b90] tabular-nums">
                          {formatCompactDate(post.publishedAt)}
                        </div>

                        <div className="flex items-center justify-end gap-2.5 pr-1 text-xs font-semibold text-[#5c7086]">
                          <span className="inline-flex items-center gap-0.5">
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                post.likedByMe ? 'fill-[#9b1c22] text-[#9b1c22]' : ''
                              }`}
                            />
                            {post.likesCount}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <MessageCircle className="w-3.5 h-3.5" />
                            {post.comments.length}
                          </span>
                        </div>
                      </div>

                      {/* Mobile Compact Bulletin Row */}
                      <div className="md:hidden px-4 py-3 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px]">
                          {post.isPinned && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#9b1c22] text-white text-[10px] font-extrabold">
                              <Pin className="w-2.5 h-2.5" />
                              {tr.board.pinned}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          {post.isAutoNews && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                                post.newsLang === 'kr'
                                  ? 'bg-[#e8eef7] text-[#123c73]'
                                  : 'bg-[#f4ebe0] text-[#7a4b1d]'
                              }`}
                            >
                              {post.newsLang === 'kr' ? 'KR' : 'US'}
                            </span>
                          )}
                          <span className="ml-auto text-[11px] font-semibold text-[#687b90] tabular-nums">
                            {formatCompactDate(post.publishedAt)}
                          </span>
                        </div>

                        <div className="text-[14.5px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] leading-snug line-clamp-2">
                          {post.title}
                        </div>

                        <div className="flex items-center justify-between text-[11.5px] text-[#5c7086] font-semibold">
                          <span className="truncate">{post.sourceName || post.authorName}</span>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="inline-flex items-center gap-1">
                              <Heart
                                className={`w-3 h-3 ${
                                  post.likedByMe ? 'fill-[#9b1c22] text-[#9b1c22]' : ''
                                }`}
                              />
                              {post.likesCount}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MessageCircle className="w-3 h-3" />
                              {post.comments.length}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bulletin Board Footer & Pagination */}
              <div className="px-4 py-3.5 bg-[#faf6ed] border-t border-[#e5decb] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold text-[#52677d]">
                  {lang === 'kr'
                    ? `총 ${visiblePosts.length}개 게시글 · ${safePage} / ${totalPages} 페이지`
                    : `${visiblePosts.length} articles · Page ${safePage} of ${totalPages}`}
                </span>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="h-8 px-2 rounded-md border border-[#d6ccb9] bg-white text-[#0e2847] disabled:opacity-40 hover:border-[#0e2847] cursor-pointer disabled:cursor-not-allowed"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => setPage(pNum)}
                        className={`min-w-[32px] h-8 px-2 rounded-md text-xs font-extrabold cursor-pointer transition-colors ${
                          pNum === safePage
                            ? 'bg-[#0c2340] text-white'
                            : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
                        }`}
                      >
                        {pNum}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="h-8 px-2 rounded-md border border-[#d6ccb9] bg-white text-[#0e2847] disabled:opacity-40 hover:border-[#0e2847] cursor-pointer disabled:cursor-not-allowed"
                      aria-label="Next page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          SECTION 2: PRO TOUR LEADERBOARD (프로 투어 리더보드 전용 섹션)
         ===================================================================== */}
      {hubTab === 'golf_news' && golfNewsSubTab === 'leaderboard' && (
        <div className="space-y-6">
          {/* Tour Selector Cards (PGA, LPGA, KPGA, KLPGA, DP) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {proLeaderboards.map((lb) => {
              const isSelected = selectedLeaderboard?.tourKey === lb.tourKey;
              const shortLabel =
                lb.tourKey === 'pga'
                  ? 'PGA'
                  : lb.tourKey === 'lpga'
                    ? 'LPGA'
                    : lb.tourKey === 'kpga'
                      ? 'KPGA'
                      : lb.tourKey === 'klpga'
                        ? 'KLPGA'
                        : 'DP';
              return (
                <button
                  key={lb.tourKey}
                  type="button"
                  onClick={() => setActiveTourKey(lb.tourKey)}
                  className={`text-left rounded-xl p-3.5 border-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0c2340] text-white border-[#0c2340] shadow-md'
                      : 'ocgb-card border-[#dcd2bf] hover:border-[#0e2847]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`text-xs font-extrabold tracking-widest uppercase ${
                        isSelected ? 'text-[#e6c98a]' : 'text-[#9b1c22]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        isSelected
                          ? 'bg-white/15 text-white'
                          : 'bg-[#0e2847]/10 text-[#0e2847]'
                      }`}
                    >
                      {lb.leaders.length > 0
                        ? `${lb.leaders.length}${lang === 'kr' ? '명' : ''}`
                        : lang === 'kr'
                          ? '휴식기'
                          : 'Off'}
                    </span>
                  </div>
                  <div
                    className={`mt-1.5 font-editorial italic font-bold text-[15px] leading-snug line-clamp-1 ${
                      isSelected ? 'text-white' : 'text-[#0e2847]'
                    }`}
                  >
                    {lb.eventName}
                  </div>
                  <div
                    className={`mt-1 text-[11px] font-semibold truncate ${
                      isSelected ? 'text-white/75' : 'text-[#5a6d82]'
                    }`}
                  >
                    {lb.statusText}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Pro Tour Full Scoreboard Table */}
          {selectedLeaderboard && (
            <div className="ocgb-card rounded-[11px] overflow-hidden">
              <div className="bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Trophy className="w-6 h-6 text-[#e6c98a] shrink-0" />
                  <div>
                    <div className="text-[11px] font-extrabold tracking-widest text-[#e6c98a] uppercase">
                      {selectedLeaderboard.tourName} &bull; {selectedLeaderboard.statusText}
                    </div>
                    <h2 className="font-editorial italic font-bold text-2xl leading-tight">
                      {selectedLeaderboard.eventName}
                    </h2>
                    {selectedLeaderboard.courseName && (
                      <p className="text-xs text-white/75 mt-0.5">
                        {selectedLeaderboard.courseName}
                      </p>
                    )}
                  </div>
                </div>
                {selectedLeaderboard.eventDate && (
                  <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-bold text-[#e6c98a]">
                    {selectedLeaderboard.eventDate}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto px-4 sm:px-6 py-3">
                {selectedLeaderboard.leaders.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#55677d] font-semibold">
                    {lang === 'kr'
                      ? '현재 진행 중인 공식 대회 스코어보드가 준비 중입니다. 상단에서 PGA 또는 LPGA 투어를 선택해 보세요.'
                      : 'Official tournament scores are currently between events. Select PGA or LPGA above.'}
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse min-w-[540px]">
                    <thead>
                      <tr className="border-b-2 border-[#e2d9c6] text-[11px] font-extrabold tracking-wider text-[#55677d] uppercase">
                        <th className="py-2.5 w-14">POS</th>
                        <th className="py-2.5">{lang === 'kr' ? '선수명' : 'PLAYER'}</th>
                        <th className="py-2.5">{lang === 'kr' ? '국가' : 'COUNTRY'}</th>
                        <th className="py-2.5 text-center">R1 – R4</th>
                        <th className="py-2.5 text-right">SCORE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ede6d7]">
                      {selectedLeaderboard.leaders.map((row) => (
                        <tr
                          key={`${selectedLeaderboard.tourKey}-${row.player}`}
                          className="hover:bg-[#f7f2e7]/80 transition-colors"
                        >
                          <td className="py-3 text-sm font-extrabold text-[#0e2847]">
                            {row.pos === 1 ? (
                              <span className="inline-flex items-center justify-center w-7 h-6 rounded bg-[#9b1c22] text-white text-xs font-extrabold">
                                1
                              </span>
                            ) : (
                              row.pos
                            )}
                          </td>
                          <td className="py-3 text-[15px] font-bold text-[#0e2847]">{row.player}</td>
                          <td className="py-3 text-xs font-semibold text-[#55677d]">
                            {row.country || '—'}
                          </td>
                          <td className="py-3 text-center text-xs font-semibold text-[#4a6078] tabular-nums">
                            {row.rounds.length > 0 ? row.rounds.join(' · ') : '—'}
                          </td>
                          <td
                            className={`py-3 text-right text-[15px] font-extrabold tabular-nums ${
                              row.score.startsWith('-') ? 'text-[#9b1c22]' : 'text-[#0e2847]'
                            }`}
                          >
                            {row.score}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* Official Pro Tour Season Schedule Section */}
          {selectedLeaderboard && (selectedLeaderboard.schedule?.length ?? 0) > 0 && (
            <div className="ocgb-card rounded-[11px] overflow-hidden">
              <div className="px-5 py-3.5 bg-[#f7f1e4] border-b border-[#e5decb] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#9b1c22] shrink-0" />
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0e2847]">
                    {lang === 'kr'
                      ? `${selectedLeaderboard.tourName} 공식 투어 스케줄`
                      : `${selectedLeaderboard.tourName} Official Schedule`}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-[#0e2847]/10 text-[#0e2847] text-[11px] font-extrabold">
                    {filteredTourSchedule.length}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: lang === 'kr' ? '전체 일정' : 'Full Season' },
                      { id: 'upcoming', label: lang === 'kr' ? '예정 대회' : 'Upcoming' },
                      { id: 'majors', label: lang === 'kr' ? '메이저·빅매치' : 'Majors' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setScheduleFilter(f.id)}
                      className={`px-3 py-1 rounded-md text-xs font-extrabold cursor-pointer transition-colors ${
                        scheduleFilter === f.id
                          ? 'bg-[#0c2340] text-white'
                          : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTourSchedule.length === 0 ? (
                <p className="py-8 text-center text-xs sm:text-sm font-semibold text-[#55677d]">
                  {lang === 'kr'
                    ? '해당 조건에 예정된 대회가 없습니다. "전체 일정"을 눌러 시즌 전체 스케줄을 확인해 보세요.'
                    : 'No events match this filter. Switch to "Full Season" to view the complete schedule.'}
                </p>
              ) : (
                <div className="divide-y divide-[#ede6d7] max-h-[420px] overflow-y-auto">
                  {filteredTourSchedule.map((ev, idx) => (
                    <div
                      key={`${selectedLeaderboard.tourKey}-sched-${idx}-${ev.name}`}
                      className={`px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
                        ev.isMajor ? 'bg-[#fcf7eb]/90' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-xs font-extrabold text-[#475e77] tabular-nums w-28 sm:w-32 shrink-0">
                          {formatScheduleRange(ev.startDate, ev.endDate)}
                        </span>
                        <div className="flex items-center gap-2 min-w-0">
                          {ev.isMajor && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#b48a3e] text-white text-[9.5px] font-extrabold uppercase shrink-0">
                              <Star className="w-2.5 h-2.5 fill-current" />
                              MAJOR
                            </span>
                          )}
                          <span className="text-sm font-bold text-[#0e2847] truncate">
                            {ev.name}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
                          ev.status === 'live'
                            ? 'bg-[#9b1c22] text-white'
                            : ev.status === 'upcoming'
                              ? 'bg-[#0e2847] text-white'
                              : 'bg-[#ede7da] text-[#5c7086]'
                        }`}
                      >
                        {ev.status === 'live'
                          ? lang === 'kr'
                            ? '진행 중'
                            : 'LIVE'
                          : ev.status === 'upcoming'
                            ? lang === 'kr'
                              ? '예정'
                              : 'UPCOMING'
                            : lang === 'kr'
                              ? '종료'
                              : 'COMPLETED'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Related Tour News in Bulletin Format */}
          {relatedTourNews.length > 0 && (
            <div className="ocgb-card rounded-[11px] overflow-hidden">
              <div className="px-5 py-3 bg-[#f7f1e4] border-b border-[#e5decb] flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#0e2847] flex items-center gap-2">
                  <Newspaper className="w-4 h-4 text-[#9b1c22]" />
                  <span>
                    {lang === 'kr'
                      ? `${selectedLeaderboard?.tourName ?? ''} 관련 최신 기사`
                      : `Latest ${selectedLeaderboard?.tourName ?? ''} Headlines`}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setGolfNewsSubTab('news');
                    if (
                      selectedLeaderboard?.tourKey === 'pga' ||
                      selectedLeaderboard?.tourKey === 'lpga' ||
                      selectedLeaderboard?.tourKey === 'kpga' ||
                      selectedLeaderboard?.tourKey === 'klpga' ||
                      selectedLeaderboard?.tourKey === 'dp_world'
                    ) {
                      setFilter(selectedLeaderboard.tourKey);
                    }
                  }}
                  className="text-xs font-extrabold text-[#9b1c22] hover:underline cursor-pointer"
                >
                  {lang === 'kr' ? '뉴스 게시판에서 더 보기 →' : 'More in News Board →'}
                </button>
              </div>
              <div className="divide-y divide-[#ede6d7]">
                {relatedTourNews.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenPost(item)}
                    className="w-full text-left px-5 py-3 hover:bg-[#f5efe2] transition-colors cursor-pointer flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold shrink-0 ${
                          item.newsLang === 'kr'
                            ? 'bg-[#e8eef7] text-[#123c73]'
                            : 'bg-[#f4ebe0] text-[#7a4b1d]'
                        }`}
                      >
                        {item.newsLang === 'kr' ? 'KR' : 'US'}
                      </span>
                      <span className="text-sm font-bold text-[#0e2847] group-hover:text-[#9b1c22] truncate">
                        {item.title}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[#687b90] shrink-0">
                      {item.sourceName} · {formatCompactDate(item.publishedAt)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* IN-SITE FULL EDITORIAL ARTICLE READER MODAL */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
          onClick={() => setActivePostId(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Reader Sticky Top Bar */}
            <div className="sticky top-0 z-10 bg-[#0c2340] text-white px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
                <span className="px-2.5 py-0.5 rounded bg-[#9b1c22] text-white uppercase">
                  {getTagBadge(activePost).label}
                </span>
                <span className="text-[#e6c98a]">{activePost.sourceName || activePost.authorName}</span>
                <span className="text-white/50">&bull;</span>
                <span className="text-white/80">{formatDate(activePost.publishedAt)}</span>
              </div>
              <button
                type="button"
                onClick={() => setActivePostId(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close article reader"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="p-5 sm:p-8">
              <h2 className="font-editorial italic font-extrabold text-2xl sm:text-3xl text-[#0e2847] leading-snug">
                {activePost.title}
              </h2>

              {activePost.imageUrl && countImagesInContent(activePost.content) === 0 && (
                <img
                  src={activePost.imageUrl}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="mt-5 w-full max-h-[420px] object-contain bg-[#0d1929]/5 rounded-xl border border-[#e3dac9] shadow-xs"
                />
              )}

              {/* Full In-Site Rich Blocks (Text + Inline Photos in Authored Order!) */}
              <div className="mt-6 space-y-5 text-[15px] sm:text-[16px] text-[#1f344d] leading-[1.8] font-normal">
                {parseRichPostBlocks(activePost.content).map((blk, idx) =>
                  blk.type === 'text' ? (
                    <p key={idx} className="whitespace-pre-line">
                      {blk.text}
                    </p>
                  ) : (
                    <figure key={idx} className="my-2">
                      <button
                        type="button"
                        onClick={() => openOriginalImage(blk.url)}
                        className="w-full rounded-xl overflow-hidden border border-[#e3dac9] bg-[#0d1929] flex items-center justify-center cursor-zoom-in shadow-xs"
                      >
                        <img
                          src={blk.url}
                          alt={blk.caption || activePost.title}
                          className="w-full max-h-[560px] object-contain"
                        />
                      </button>
                      {blk.caption && (
                        <figcaption className="mt-1.5 text-center text-xs font-semibold text-[#5a6d82]">
                          {blk.caption}
                        </figcaption>
                      )}
                    </figure>
                  ),
                )}
              </div>

              {/* Action Bar + Author Delete + Discreet Source Link */}
              <div className="mt-7 pt-5 border-t border-[#e3dac9] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleLike(activePost.id)}
                    className={`min-h-[42px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                      activePost.likedByMe
                        ? 'bg-[#9b1c22] text-white border-[#9b1c22]'
                        : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#9b1c22]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${activePost.likedByMe ? 'fill-current' : ''}`} />
                    <span>
                      {tr.gallery.likes} ({activePost.likesCount})
                    </span>
                  </button>
                  <span className="text-xs font-bold text-[#5a6d82]">
                    {tr.gallery.comments} ({activePost.comments.length})
                  </span>
                  {activePost.canDelete && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditPostModal(activePost)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-[#0e2847]/30 bg-white text-[#0e2847] hover:bg-[#0e2847] hover:text-white transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{lang === 'kr' ? '수정' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingPostId === activePost.id}
                        onClick={() => handleDeletePost(activePost)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-[#9b1c22]/40 bg-red-50 text-[#9b1c22] hover:bg-[#9b1c22] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{lang === 'kr' ? '삭제' : 'Delete'}</span>
                      </button>
                    </>
                  )}
                </div>

                {activePost.sourceUrl && (
                  <a
                    href={activePost.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d6ccb9] bg-white hover:border-[#0e2847] text-[#354c66] text-xs font-bold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'kr' ? '원문 출처' : 'Original Source'} ({activePost.sourceName})
                    </span>
                  </a>
                )}
              </div>

              {/* Member Discussion Comments */}
              <div className="mt-5 space-y-2.5">
                {activePost.comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg bg-white border border-[#e6decb] px-4 py-3 text-sm"
                  >
                    <div className="font-extrabold text-xs text-[#0e2847]">{c.authorName}</div>
                    <p className="text-[#2f455e] mt-0.5 text-xs sm:text-sm">{c.content}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleComment} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={tr.gallery.addComment}
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-lg bg-[#0e2847] hover:bg-[#193a63] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{tr.gallery.postComment}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Write Community Post Modal — Visual Inline-Photo Block Editor */}
      {writeOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setWriteOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-[#0e2847] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PenSquare className="w-5 h-5 text-[#e6c98a]" />
                <h3 className="font-condensed font-bold text-lg tracking-wider uppercase">
                  {editingPostId
                    ? lang === 'kr'
                      ? '게시글 수정 (글 · 사진 편집)'
                      : 'Edit Club Post'
                    : lang === 'kr'
                      ? '동호회 게시판 글쓰기 (글 중간 사진 자유 삽입)'
                      : 'Write Club Post (Insert Photos Anywhere)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWriteOpen(false)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="p-5 sm:p-6 space-y-4">
              {publishErr && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                  {publishErr}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                    {tr.board.postCategory}
                  </label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm font-semibold text-[#0e2847]"
                  >
                    <option value="club_news">
                      {lang === 'kr' ? '동호회 뉴스 · 공지' : 'Club News'}
                    </option>
                    <option value="round_review">
                      {lang === 'kr' ? '라운드 후기' : 'Round Review'}
                    </option>
                    <option value="tip">{lang === 'kr' ? '골프 팁 (Tip)' : 'Golf Tip'}</option>
                    <option value="gear_witb">
                      {lang === 'kr' ? '장비 · WITB' : 'Gear & WITB'}
                    </option>
                    <option value="free">{lang === 'kr' ? '자유' : 'Free'}</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                    {tr.board.postTitle}
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={
                      lang === 'kr'
                        ? '제목을 입력하세요 (예: 탈레가 라운드 후기 / 드라이버 팁)'
                        : 'Enter title...'
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                  />
                </div>
              </div>

              {/* Visual Block Editor (Text + Inline Photos between paragraphs) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase text-[#334b66]">
                    {lang === 'kr'
                      ? '본문 작성 (글 중간 원하는 위치에 사진 추가 가능)'
                      : 'Content Blocks (Insert Photos Between Paragraphs)'}
                  </label>
                  <span className="text-[11px] font-bold text-[#5a6d82]">
                    {lang === 'kr'
                      ? `사진 ${editorBlocks.filter((b) => b.type === 'image').length}장 첨부됨`
                      : `${editorBlocks.filter((b) => b.type === 'image').length} photo(s)`}
                  </span>
                </div>

                <div className="space-y-3">
                  {editorBlocks.map((blk, idx) => (
                    <div
                      key={blk.id}
                      className="rounded-xl border border-[#ddd3bf] bg-white p-3 space-y-2 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#5a6d82]">
                        <span className="uppercase tracking-wider">
                          {blk.type === 'text'
                            ? lang === 'kr'
                              ? `글 단락 #${idx + 1}`
                              : `Text #${idx + 1}`
                            : lang === 'kr'
                              ? `사진 #${idx + 1}`
                              : `Photo #${idx + 1}`}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveBlock(idx, -1)}
                            className="w-6 h-6 rounded border border-[#e3dac9] hover:border-[#0e2847] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                            title={lang === 'kr' ? '위로 이동' : 'Move up'}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === editorBlocks.length - 1}
                            onClick={() => handleMoveBlock(idx, 1)}
                            className="w-6 h-6 rounded border border-[#e3dac9] hover:border-[#0e2847] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                            title={lang === 'kr' ? '아래로 이동' : 'Move down'}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {editorBlocks.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveBlock(idx)}
                              className="w-6 h-6 rounded border border-red-200 text-[#9b1c22] hover:bg-[#9b1c22] hover:text-white flex items-center justify-center cursor-pointer"
                              title={lang === 'kr' ? '블록 삭제' : 'Remove block'}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {blk.type === 'text' ? (
                        <textarea
                          rows={3}
                          value={blk.text}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditorBlocks((prev) =>
                              prev.map((item) =>
                                item.id === blk.id && item.type === 'text'
                                  ? { ...item, text: val }
                                  : item,
                              ),
                            );
                          }}
                          placeholder={
                            lang === 'kr'
                              ? '후기, 골프 팁, 동호회 소식을 자유롭게 입력하세요...'
                              : 'Write your story, tip, or club news here...'
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#fcfaf5] border border-[#e5decb] text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                        />
                      ) : (
                        <div className="space-y-2">
                          <div className="rounded-lg overflow-hidden bg-[#0d1929] max-h-64 flex items-center justify-center border border-[#e3dac9]">
                            <img
                              src={blk.previewUrl}
                              alt=""
                              className="max-h-64 w-full object-contain"
                            />
                          </div>
                          <input
                            type="text"
                            value={blk.caption}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditorBlocks((prev) =>
                                prev.map((item) =>
                                  item.id === blk.id && item.type === 'image'
                                    ? { ...item, caption: val }
                                    : item,
                                ),
                              );
                            }}
                            placeholder={
                              lang === 'kr' ? '사진 설명 (선택 사항)' : 'Photo caption (optional)'
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-[#fcfaf5] border border-[#e5decb] text-xs text-[#0e2847]"
                          />
                        </div>
                      )}

                      {/* Inline Insert Toolbar right under every block! */}
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0e2847]/8 hover:bg-[#0e2847] hover:text-white text-[#0e2847] text-[11.5px] font-extrabold cursor-pointer transition-colors">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'kr'
                              ? '이 아래에 사진 넣기 (여러 장 가능)'
                              : 'Insert Photo(s) Below'}
                          </span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            onChange={(e) => handleInsertPhotosAfter(idx, e)}
                            className="hidden"
                          />
                        </label>
                        {blk.type === 'image' && (
                          <button
                            type="button"
                            onClick={() => handleAddTextBlockAfter(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f5efe2] hover:bg-[#e8dec9] text-[#354c66] text-[11.5px] font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{lang === 'kr' ? '아래에 글 추가' : 'Add Text Below'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={publishing}
                className="w-full min-h-[46px] rounded-lg bg-[#9b1c22] hover:bg-[#82151a] disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
              >
                {publishing
                  ? lang === 'kr'
                    ? '사진 처리 및 저장 중...'
                    : 'Uploading & Saving...'
                  : editingPostId
                    ? lang === 'kr'
                      ? '수정 내용 저장'
                      : 'Save Changes'
                    : tr.board.publishPost}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
