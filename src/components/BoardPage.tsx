import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Clock,
  ExternalLink,
  Film,
  Globe,
  Heart,
  ImagePlus,
  Images,
  LayoutGrid,
  Link2,
  List,
  MessageCircle,
  MessageSquare,
  Newspaper,
  PenSquare,
  Pencil,
  Pin,
  RefreshCw,
  Search,
  Send,
  Share2,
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
  countVideosInContent,
  extractPlainTextFromContent,
  parseRichPostBlocks,
  type BoardPost,
  type GalleryPhoto,
  type Member,
  type NewsSyncLog,
  type ProLeaderboard,
} from '../types/api';
import { ClubPostComposer, type ClubPostCategoryKey } from './ClubPostComposer';
import { GalleryPage } from './GalleryPage';
import { RichPostContent } from './RichPostContent';
import { copyShareText, OCGB_BAND_URL, openBandShare } from '../utils/bandShare';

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
  onChangeSection?: (section: BoardHubSection) => void;
  onClearInitialPost?: () => void;
  onClearInitialPhoto?: () => void;
  onRefresh: () => Promise<void>;
  onRefreshGallery: () => Promise<void>;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}

type ClubFilterKey = 'all' | 'club_news' | 'reviews_tips' | 'free';

const extractCoverImageFromPost = (post: BoardPost): string | null => {
  const blocks = parseRichPostBlocks(post.content);
  const firstImg = blocks.find((b) => b.type === 'image');
  if (firstImg && firstImg.type === 'image') return firstImg.url;
  return post.imageUrl || null;
};

const estimateReadMinutes = (content: string): number => {
  const plain = extractPlainTextFromContent(content);
  const chars = plain.length;
  return Math.max(1, Math.round(chars / 450));
};

const getAuthorInitials = (name: string): string => {
  const parts = (name || 'M').trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'M').slice(0, 2).toUpperCase();
};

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
  onChangeSection,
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
  const [clubViewMode, setClubViewMode] = useState<'list' | 'cards'>('list');
  const [clubVisibleCount, setClubVisibleCount] = useState(15);
  const [filter, setFilter] = useState<NewsFilterKey>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | 'kr' | 'en'>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [activeTourKey, setActiveTourKey] = useState<string>(initialTourKey || 'pga');
  const [scheduleFilter, setScheduleFilter] = useState<'upcoming' | 'majors' | 'all'>('all');
  const [activePostId, setActivePostId] = useState<string | null>(initialPostId);
  const [writeOpen, setWriteOpen] = useState(false);
  const [startBandImport, setStartBandImport] = useState(false);
  const [composerCategory, setComposerCategory] = useState<ClubPostCategoryKey>('round_review');
  const [editingPost, setEditingPost] = useState<BoardPost | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [likingPostId, setLikingPostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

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
    return clubPosts
      .filter((p) => {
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
      })
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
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
    if (likingPostId === postId) return;
    setLikingPostId(postId);
    try {
      await api.toggleBoardLike(postId);
      await onRefresh();
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : lang === 'kr'
            ? '좋아요 처리 중 오류가 발생했습니다.'
            : 'Failed to update like.',
      );
    } finally {
      setLikingPostId(null);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !commentText.trim() || submittingComment) return;
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    setSubmittingComment(true);
    try {
      await api.addBoardComment(activePost.id, commentText.trim());
      setCommentText('');
      await onRefresh();
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : lang === 'kr'
            ? '댓글 등록 중 오류가 발생했습니다.'
            : 'Failed to post comment.',
      );
    } finally {
      setSubmittingComment(false);
    }
  };

  useEffect(() => {
    setCommentText('');
  }, [activePostId]);

  useEffect(() => {
    setClubVisibleCount(15);
  }, [clubFilter, clubQuery]);

  const openNewPostModal = (cat: ClubPostCategoryKey = 'round_review', withBandImport = false) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    setEditingPost(null);
    setComposerCategory(cat);
    setStartBandImport(withBandImport);
    setWriteOpen(true);
  };

  const openEditPostModal = (post: BoardPost) => {
    setEditingPost(post);
    setStartBandImport(false);
    setActivePostId(null);
    setWriteOpen(true);
  };

  useEffect(() => {
    if (!activePostId || writeOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') setActivePostId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activePostId, writeOpen]);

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
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
        return;
      } catch {
        // fallback below
      }
    }
    window.open(src, '_blank', 'noopener,noreferrer');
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
    return {
      label: lang === 'kr' ? '자유 수다' : 'Free Talk',
      cls: 'bg-[#0e2847]/12 text-[#0e2847]',
    };
  };

  const pagedClubPosts = visibleClubPosts.slice(0, clubVisibleCount);
  const remainingClubCount = Math.max(0, visibleClubPosts.length - pagedClubPosts.length);

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1
            className={`${
              lang === 'en' ? 'font-editorial italic' : 'font-kr'
            } font-extrabold text-3xl sm:text-4xl text-[#0e2847]`}
          >
            {lang === 'kr' ? 'OCGB 게시판 · 커뮤니티' : 'OCGB Community Board'}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
            {lang === 'kr'
              ? '동호회 뉴스·라운드 후기·골프 팁 게시판(글 중간 사진 자유 삽입), 포토 갤러리(다중 사진 업로드), 일간 골프 뉴스 & 프로 투어 리더보드를 한곳에서 이용하세요.'
              : 'Club news, round reviews & golf tips with inline photos, multi-photo gallery, plus daily KR/US golf news and pro tour leaderboards.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={OCGB_BAND_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#03c75a] hover:bg-[#02b150] text-white text-xs sm:text-sm font-extrabold shadow-xs transition-colors"
          >
            <span>{lang === 'kr' ? 'OCGB BAND 바로가기' : 'OCGB BAND'}</span>
            <ExternalLink className="w-4 h-4" />
          </a>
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
          onClick={() => {
            setHubTab('club');
            onChangeSection?.('club');
          }}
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
          onClick={() => {
            setHubTab('gallery');
            onChangeSection?.('gallery');
          }}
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
          onClick={() => {
            setHubTab('golf_news');
            onChangeSection?.(golfNewsSubTab === 'leaderboard' ? 'leaderboard' : 'news');
          }}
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
          HUB TAB 1: OCGB 동호회 게시판 (모던 매거진 커뮤니티 피드)
         ===================================================================== */}
      {hubTab === 'club' && (
        <div className="space-y-5">
          {/* Quick-Write Studio Prompt Bar (Modern Community Composer Entry) */}
          <div className="rounded-2xl bg-white border border-[#e3dac7] shadow-[0_4px_20px_rgba(14,40,71,0.05)] p-4 sm:p-5">
            <div className="flex items-center gap-3.5">
              {currentUser?.profilePhoto ? (
                <img
                  src={currentUser.profilePhoto}
                  alt={currentUser.name}
                  className="w-11 h-11 rounded-full object-cover border border-[#e3dac7] shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0e2847] to-[#1d4473] text-[#e6c98a] font-extrabold text-sm flex items-center justify-center shrink-0 shadow-2xs">
                  {getAuthorInitials(currentUser?.name ?? 'OC')}
                </div>
              )}

              <button
                type="button"
                onClick={() => openNewPostModal('round_review')}
                className="flex-1 min-h-[46px] text-left px-4 py-2.5 rounded-full bg-[#f7f3ea] hover:bg-[#f0e9da] border border-[#e6dfd1] text-sm text-[#5c7086] hover:text-[#0e2847] font-medium transition-colors cursor-pointer"
              >
                {currentUser
                  ? lang === 'kr'
                    ? `${currentUser.name}님, 오늘의 라운드 후기나 골프 팁을 나눠보세요...`
                    : `Share a round review, golf tip, or club news, ${currentUser.name}...`
                  : lang === 'kr'
                    ? '로그인하고 라운드 후기, 골프 팁, 동호회 소식을 작성해 보세요...'
                    : 'Sign in to share round reviews, golf tips, and club news...'}
              </button>

              <button
                type="button"
                onClick={() => openNewPostModal('round_review', true)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#eefaf3] hover:bg-[#03c75a] text-[#0c6b37] hover:text-white border border-[#b7e4c7] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shrink-0"
              >
                <ClipboardPaste className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{lang === 'kr' ? 'BAND 가져오기' : 'Import BAND'}</span>
                <span className="sm:hidden">BAND</span>
              </button>

              <button
                type="button"
                onClick={() => openNewPostModal('round_review')}
                className="hidden sm:inline-flex min-h-[44px] items-center gap-2 px-5 py-2 rounded-full bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-extrabold shadow-xs transition-colors cursor-pointer shrink-0"
              >
                <PenSquare className="w-4 h-4" />
                <span>{lang === 'kr' ? '새 글 쓰기' : 'New Post'}</span>
              </button>
            </div>

            <div className="mt-3.5 pt-3 border-t border-[#f1eadc] flex items-center gap-2 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'round_review', emoji: '⛳', kr: '라운드 후기', en: 'Round Review' },
                  { id: 'tip', emoji: '💡', kr: '골프 팁 공유', en: 'Golf Tip' },
                  { id: 'club_news', emoji: '📢', kr: '동호회 뉴스', en: 'Club News' },
                  { id: 'gear_witb', emoji: '🏌️', kr: '장비 · WITB', en: 'Gear & WITB' },
                  { id: 'free', emoji: '💬', kr: '자유 수다', en: 'Free Talk' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => openNewPostModal(chip.id)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#faf7f1] hover:bg-[#0e2847] hover:text-white border border-[#e6dfd1] text-xs font-bold text-[#354c66] transition-colors cursor-pointer"
                >
                  <span>{chip.emoji}</span>
                  <span>{lang === 'kr' ? chip.kr : chip.en}</span>
                </button>
              ))}
              <span className="ml-auto hidden lg:inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#7b8b9c] shrink-0">
                <ImagePlus className="w-3.5 h-3.5 text-[#9b1c22]" />
                <span>{lang === 'kr' ? '사진 중간 삽입 · 실시간 미리보기 지원' : 'Inline photos & live preview'}</span>
              </span>
            </div>
          </div>

          {/* Filter Pills + Search + View Switcher (Cards vs Compact List) */}
          <div className="rounded-2xl bg-white/90 border border-[#e3dac7] p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', kr: '전체', en: 'All' },
                  { id: 'club_news', kr: '동호회 뉴스 · 공지', en: 'Club News' },
                  { id: 'reviews_tips', kr: '후기 · 팁 · 장비', en: 'Reviews, Tips & Gear' },
                  { id: 'free', kr: '자유 수다', en: 'Free Talk' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setClubFilter(tab.id)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-all ${
                    clubFilter === tab.id
                      ? tab.id === 'club_news'
                        ? 'bg-[#9b1c22] text-white shadow-xs'
                        : 'bg-[#0e2847] text-white shadow-xs'
                      : 'bg-[#faf7f1] border border-[#e2d9c6] text-[#354c66] hover:border-[#0e2847] hover:text-[#0e2847]'
                  }`}
                >
                  {lang === 'kr' ? tab.kr : tab.en}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-[#6b7d91] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={clubQuery}
                  onChange={(e) => setClubQuery(e.target.value)}
                  placeholder={lang === 'kr' ? '제목, 내용, 작성자 검색...' : 'Search club posts...'}
                  className="w-full min-h-[40px] pl-10 pr-3.5 py-1.5 rounded-full bg-[#faf7f1] border border-[#e2d9c6] text-sm text-[#0e2847] placeholder:text-[#8d9cad] focus:bg-white focus:outline-none focus:border-[#0e2847] transition-colors"
                />
              </div>

              {/* List (Default) vs Cards Switcher */}
              <div className="inline-flex items-center bg-[#f3ede0] p-1 rounded-xl border border-[#e3dac7] shrink-0">
                <button
                  type="button"
                  onClick={() => setClubViewMode('list')}
                  className={`w-9 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                    clubViewMode === 'list'
                      ? 'bg-white text-[#0e2847] shadow-2xs'
                      : 'text-[#687b90] hover:text-[#0e2847]'
                  }`}
                  title={lang === 'kr' ? '1줄 게시판 목록형 (기본)' : '1-Line Bulletin List (Default)'}
                  aria-label="Bulletin list view"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setClubViewMode('cards')}
                  className={`w-9 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                    clubViewMode === 'cards'
                      ? 'bg-white text-[#0e2847] shadow-2xs'
                      : 'text-[#687b90] hover:text-[#0e2847]'
                  }`}
                  title={lang === 'kr' ? '매거진 카드형 보기' : 'Editorial Card View'}
                  aria-label="Editorial card view"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {visibleClubPosts.length === 0 ? (
            <div className="rounded-3xl bg-white border border-[#e3dac7] py-16 px-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#f5efe2] text-[#9b1c22] flex items-center justify-center mx-auto">
                <MessageSquare className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-extrabold text-[#0e2847]">
                  {clubQuery.trim()
                    ? lang === 'kr'
                      ? '검색 결과가 없습니다'
                      : 'No matching posts found'
                    : lang === 'kr'
                      ? '아직 등록된 게시글이 없습니다'
                      : 'No club posts yet'}
                </p>
                <p className="text-xs sm:text-sm text-[#687b90] font-medium">
                  {lang === 'kr'
                    ? '첫 번째 동호회 뉴스, 라운드 후기, 골프 팁을 사진과 함께 공유해 보세요!'
                    : 'Be the first to share club news, round reviews, or golf tips with photos!'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openNewPostModal('round_review')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer"
              >
                <PenSquare className="w-4 h-4" />
                <span>{lang === 'kr' ? '첫 글 작성하기' : 'Write First Post'}</span>
              </button>
            </div>
          ) : clubViewMode === 'cards' ? (
            /* MODERN EDITORIAL CARD FEED */
            <div className="space-y-3.5">
              {pagedClubPosts.map((post) => {
                const badge = getTagBadge(post);
                const photoCount = countImagesInContent(post.content) || (post.imageUrl ? 1 : 0);
                const coverUrl = extractCoverImageFromPost(post);
                const excerpt = extractPlainTextFromContent(post.content)
                  .replace(/^##\s+/gm, '')
                  .replace(/^>\s+/gm, '')
                  .replace(/^---$/gm, '')
                  .trim();
                const readMin = estimateReadMinutes(post.content);

                return (
                  <article
                    key={post.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenPost(post)}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        void handleOpenPost(post);
                      }
                    }}
                    className={`group rounded-2xl bg-white border transition-all duration-200 cursor-pointer hover:shadow-[0_10px_30px_rgba(14,40,71,0.09)] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[#0e2847] ${
                      post.isPinned
                        ? 'border-[#d9b882] bg-gradient-to-r from-[#fffdf8] to-[#fbf6eb]'
                        : 'border-[#e5decb] hover:border-[#cbbd9f]'
                    }`}
                  >
                    <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-stretch gap-4 sm:gap-6">
                      {/* Left Content Column */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          {/* Top Meta Strip: Category + Pinned + Author + Date */}
                          <div className="flex items-center flex-wrap gap-2 mb-2.5">
                            {post.isPinned && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#b48a3e] text-white text-[10.5px] font-extrabold">
                                <Pin className="w-3 h-3" />
                                {lang === 'kr' ? '고정' : 'PIN'}
                              </span>
                            )}
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            <span className="text-xs font-bold text-[#354c66] inline-flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-full bg-[#0e2847]/10 text-[#0e2847] text-[10px] font-extrabold inline-flex items-center justify-center">
                                {getAuthorInitials(post.authorName)}
                              </span>
                              <span>{post.authorName}</span>
                            </span>
                            <span className="text-[#c5baa5]">&middot;</span>
                            <span className="text-xs font-medium text-[#75879b] tabular-nums">
                              {formatDate(post.publishedAt)}
                            </span>
                            <span className="hidden sm:inline text-[#c5baa5]">&middot;</span>
                            <span className="hidden sm:inline text-[11px] font-medium text-[#8a9aad]">
                              {lang === 'kr' ? `약 ${readMin}분 읽기` : `${readMin} min read`}
                            </span>
                          </div>

                          {/* Title + Excerpt (paired with compact right thumbnail on mobile) */}
                          <div className="flex items-start gap-3">
                            <div className="flex-1 min-w-0">
                              <h3 className="text-[17px] sm:text-[20px] font-extrabold text-[#0e2847] group-hover:text-[#9b1c22] leading-snug tracking-tight transition-colors line-clamp-2">
                                {post.title}
                              </h3>

                              {excerpt && (
                                <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-[#4e637a] leading-relaxed line-clamp-2">
                                  {excerpt}
                                </p>
                              )}
                            </div>

                            {coverUrl && (
                              <div className="relative sm:hidden w-20 h-20 shrink-0 rounded-xl overflow-hidden bg-[#f4efe4] border border-[#e5decb]">
                                <img
                                  src={coverUrl}
                                  alt={post.title}
                                  loading="lazy"
                                  onError={(e) => {
                                    e.currentTarget.parentElement!.style.display = 'none';
                                  }}
                                  className="w-full h-full object-cover"
                                />
                                {photoCount > 1 && (
                                  <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full bg-black/70 text-white text-[9.5px] font-extrabold">
                                    +{photoCount - 1}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Bottom Engagement & Author Actions Bar */}
                        <div className="mt-4 pt-3 border-t border-[#f2ecdf] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 sm:gap-3 text-xs font-bold text-[#5a6d82]">
                            <button
                              type="button"
                              disabled={likingPostId === post.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleLike(post.id);
                              }}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                                post.likedByMe
                                  ? 'bg-[#9b1c22]/10 border-[#9b1c22]/30 text-[#9b1c22]'
                                  : 'bg-[#faf7f1] border-[#eae2d2] text-[#4d6278] hover:border-[#9b1c22] hover:text-[#9b1c22]'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-[#9b1c22]' : ''}`}
                              />
                              <span className="tabular-nums">{post.likesCount}</span>
                            </button>

                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#faf7f1] border border-[#eae2d2] text-[#4d6278]">
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span className="tabular-nums">{post.comments.length}</span>
                            </span>

                            {photoCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0e2847]/8 text-[#0e2847] text-[11px] font-extrabold">
                                <Images className="w-3.5 h-3.5 text-[#9b1c22]" />
                                <span>{photoCount}</span>
                              </span>
                            )}
                          </div>

                          {post.canDelete && (
                            <div
                              className="flex items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => openEditPostModal(post)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-[#354c66] hover:bg-[#0e2847] hover:text-white border border-[#e3dac7] transition-colors cursor-pointer"
                                title={lang === 'kr' ? '수정' : 'Edit'}
                              >
                                <Pencil className="w-3 h-3" />
                                <span className="hidden sm:inline">{lang === 'kr' ? '수정' : 'Edit'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={deletingPostId === post.id}
                                onClick={() => void handleDeletePost(post)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-[#9b1c22] hover:bg-[#9b1c22] hover:text-white border border-[#9b1c22]/25 transition-colors cursor-pointer disabled:opacity-40"
                                title={lang === 'kr' ? '삭제' : 'Delete'}
                              >
                                <Trash2 className="w-3 h-3" />
                                <span className="hidden sm:inline">{lang === 'kr' ? '삭제' : 'Delete'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Desktop Right Cover Photo Thumbnail */}
                      {coverUrl && (
                        <div className="hidden sm:block relative sm:w-48 lg:w-52 shrink-0 rounded-xl overflow-hidden bg-[#f4efe4] border border-[#e5decb] aspect-[4/3] self-center">
                          <img
                            src={coverUrl}
                            alt={post.title}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.parentElement!.style.display = 'none';
                            }}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          {photoCount > 1 && (
                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10.5px] font-extrabold backdrop-blur-xs">
                              <Images className="w-3 h-3" />
                              <span>+{photoCount - 1}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}

              {remainingClubCount > 0 && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setClubVisibleCount((c) => c + 12)}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white hover:bg-[#0e2847] hover:text-white border border-[#d9ceb9] text-[#0e2847] text-xs sm:text-sm font-extrabold shadow-2xs transition-colors cursor-pointer"
                  >
                    <span>
                      {lang === 'kr'
                        ? `게시글 더 보기 (${remainingClubCount}개 남음)`
                        : `Load More Posts (${remainingClubCount} more)`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* 1-LINE BULLETIN BOARD LIST VIEW (DEFAULT — MATCHING DAILY GOLF NEWS) */
            <div className="ocgb-card rounded-[11px] overflow-hidden">
              <div className="hidden md:grid md:grid-cols-[56px_116px_1fr_140px_86px_104px] items-center bg-[#0c2340] text-white/90 text-[11px] font-extrabold tracking-wider uppercase px-4 py-3">
                <span className="text-center">{lang === 'kr' ? '번호' : 'NO'}</span>
                <span className="text-center">{lang === 'kr' ? '분류' : 'CATEGORY'}</span>
                <span className="pl-2">{lang === 'kr' ? '제목' : 'TITLE'}</span>
                <span>{lang === 'kr' ? '작성자' : 'AUTHOR'}</span>
                <span className="text-center">{lang === 'kr' ? '등록일' : 'DATE'}</span>
                <span className="text-right pr-1">{lang === 'kr' ? '반응' : 'STATS'}</span>
              </div>

              <div className="divide-y divide-[#ebe4d5]">
                {pagedClubPosts.map((post, idx) => {
                  const badge = getTagBadge(post);
                  const photoCount = countImagesInContent(post.content) || (post.imageUrl ? 1 : 0);
                  const videoCount = countVideosInContent(post.content);
                  const rowNo = visibleClubPosts.length - idx;
                  return (
                    <div
                      key={post.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenPost(post)}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          void handleOpenPost(post);
                        }
                      }}
                      className={`group hover:bg-[#f5efe2]/90 focus-visible:bg-[#f5efe2] focus-visible:outline-none transition-colors cursor-pointer ${
                        post.isPinned ? 'bg-[#fbf4e9]/85' : 'bg-white'
                      }`}
                    >
                      <div className="hidden md:grid md:grid-cols-[56px_116px_1fr_140px_86px_104px] items-center px-4 py-3 gap-2">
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

                        <div className="flex justify-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>

                        <div className="pl-2 pr-2 flex items-center gap-2 min-w-0">
                          <span className="text-[14.5px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] truncate transition-colors">
                            {post.title}
                          </span>
                          {photoCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#0e2847]/8 text-[#0e2847] text-[10px] font-extrabold shrink-0">
                              <Images className="w-3 h-3 text-[#9b1c22]" />
                              <span>{photoCount}</span>
                            </span>
                          )}
                          {videoCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#9b1c22]/10 text-[#9b1c22] text-[10px] font-extrabold shrink-0">
                              <Film className="w-3 h-3" />
                              <span>{videoCount}</span>
                            </span>
                          )}
                          {post.comments.length > 0 && (
                            <span className="text-[11.5px] font-extrabold text-[#9b1c22] shrink-0">
                              [{post.comments.length}]
                            </span>
                          )}
                        </div>

                        <span className="text-xs font-semibold text-[#475e77] truncate">
                          {post.authorName}
                        </span>

                        <span className="text-center text-xs font-semibold text-[#687b90] tabular-nums">
                          {formatCompactDate(post.publishedAt)}
                        </span>

                        <div className="flex items-center justify-end gap-2 pr-1 text-xs font-semibold text-[#5c7086]">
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
                          {post.canDelete && (
                            <span
                              className="inline-flex items-center gap-1 ml-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => openEditPostModal(post)}
                                title={lang === 'kr' ? '수정' : 'Edit'}
                                aria-label={lang === 'kr' ? '게시글 수정' : 'Edit post'}
                                className="w-6 h-6 rounded hover:bg-[#0e2847] hover:text-white text-[#475e77] flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingPostId === post.id}
                                onClick={() => void handleDeletePost(post)}
                                title={lang === 'kr' ? '삭제' : 'Delete'}
                                aria-label={lang === 'kr' ? '게시글 삭제' : 'Delete post'}
                                className="w-6 h-6 rounded hover:bg-[#9b1c22] hover:text-white text-[#9b1c22] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Mobile Compact 1-Line-Style Row */}
                      <div className="md:hidden px-4 py-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {post.isPinned && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#9b1c22] text-white text-[10px] font-extrabold">
                                <Pin className="w-2.5 h-2.5" />
                                {lang === 'kr' ? '공지' : 'PIN'}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            {photoCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#0e2847]/8 text-[#0e2847] text-[10px] font-extrabold">
                                <Images className="w-3 h-3 text-[#9b1c22]" />
                                <span>{photoCount}</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-[#687b90] tabular-nums">
                            {formatCompactDate(post.publishedAt)}
                          </span>
                        </div>
                        <div className="text-[14.5px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] leading-snug truncate">
                          {post.title}
                        </div>
                        <div className="flex items-center justify-between text-[11.5px] text-[#5c7086] font-semibold">
                          <span>{post.authorName}</span>
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Heart
                                className={`w-3 h-3 ${
                                  post.likedByMe ? 'fill-[#9b1c22] text-[#9b1c22]' : ''
                                }`}
                              />
                              {post.likesCount}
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

              {/* Bulletin Board Footer */}
              <div className="px-4 py-3 bg-[#faf6ed] border-t border-[#e5decb] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#52677d]">
                  {lang === 'kr'
                    ? `총 ${visibleClubPosts.length}개 게시글`
                    : `${visibleClubPosts.length} post${visibleClubPosts.length === 1 ? '' : 's'}`}
                </span>
                {remainingClubCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setClubVisibleCount((c) => c + 15)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white hover:bg-[#0e2847] hover:text-white border border-[#d6ccb9] text-[#0e2847] text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    <span>
                      {lang === 'kr'
                        ? `더 보기 (${remainingClubCount}개 남음)`
                        : `Load More (${remainingClubCount} more)`}
                    </span>
                  </button>
                )}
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
            onClick={() => {
              setGolfNewsSubTab('news');
              onChangeSection?.('news');
            }}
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
            onClick={() => {
              setGolfNewsSubTab('leaderboard');
              onChangeSection?.('leaderboard');
            }}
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
          role="dialog"
          aria-modal="true"
          aria-label={activePost.title}
          className="fixed inset-0 z-50 bg-[#081629]/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
          onClick={() => setActivePostId(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[94vh] overflow-y-auto rounded-3xl bg-white border border-[#e3dac7] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Reader Sticky Minimal Top Bar */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-[#ece4d3] px-5 sm:px-8 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap text-xs font-bold min-w-0">
                <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${getTagBadge(activePost).cls}`}>
                  {getTagBadge(activePost).label}
                </span>
                <span className="text-[#5a6d82] truncate">
                  {activePost.sourceName || activePost.authorName}
                </span>
                <span className="text-[#cfc5b2]">&middot;</span>
                <span className="text-[#788a9d]">{formatDate(activePost.publishedAt)}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activePost.canDelete && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditPostModal(activePost)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border border-[#d6ccb9] bg-[#faf7f1] text-[#0e2847] hover:bg-[#0e2847] hover:text-white transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{lang === 'kr' ? '수정' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingPostId === activePost.id}
                      onClick={() => handleDeletePost(activePost)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border border-[#9b1c22]/30 bg-red-50 text-[#9b1c22] hover:bg-[#9b1c22] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{lang === 'kr' ? '삭제' : 'Delete'}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActivePostId(null)}
                  className="w-9 h-9 rounded-full bg-[#f4efe3] hover:bg-[#e7decb] flex items-center justify-center cursor-pointer transition-colors"
                  aria-label="Close article reader"
                >
                  <X className="w-5 h-5 text-[#0e2847]" />
                </button>
              </div>
            </div>

            <div className="px-6 sm:px-12 py-7 sm:py-10">
              {/* Editorial Article Header */}
              <h2
                className={`${
                  lang === 'en' ? 'font-editorial italic' : 'font-kr'
                } font-extrabold text-2xl sm:text-4xl text-[#0e2847] leading-snug tracking-tight`}
              >
                {activePost.title}
              </h2>

              <div className="mt-5 pb-6 mb-7 border-b border-[#efe8d8] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0e2847] to-[#1e4675] text-[#e6c98a] font-extrabold text-xs flex items-center justify-center shadow-2xs">
                    {getAuthorInitials(activePost.sourceName || activePost.authorName)}
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#0e2847]">
                      {activePost.sourceName || activePost.authorName}
                    </div>
                    <div className="text-xs font-medium text-[#75879b]">
                      {formatDate(activePost.publishedAt)} &middot;{' '}
                      {lang === 'kr'
                        ? `약 ${estimateReadMinutes(activePost.content)}분 읽기`
                        : `${estimateReadMinutes(activePost.content)} min read`}
                    </div>
                  </div>
                </div>

                {activePost.sourceUrl && (
                  <a
                    href={activePost.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#dfd5c1] bg-[#faf7f1] hover:border-[#0e2847] text-[#354c66] text-xs font-bold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'kr' ? '원문 출처' : 'Original Source'} ({activePost.sourceName})
                    </span>
                  </a>
                )}
              </div>

              {/* Full In-Site Rich Blocks (Headings, Quotes, Dividers, Paragraphs, Zoomable Inline Photos) */}
              <RichPostContent
                lang={lang}
                blocks={parseRichPostBlocks(activePost.content)}
                fallbackImageUrl={activePost.imageUrl}
                title={activePost.title}
                onImageClick={openOriginalImage}
              />

              {/* Bottom Reactions Bar */}
              <div className="mt-10 pt-6 border-t border-[#efe8d8] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={likingPostId === activePost.id}
                    onClick={() => handleLike(activePost.id)}
                    className={`min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs sm:text-sm font-extrabold border cursor-pointer disabled:opacity-50 transition-all ${
                      activePost.likedByMe
                        ? 'bg-[#9b1c22] text-white border-[#9b1c22] shadow-xs'
                        : 'bg-[#faf7f1] text-[#0e2847] border-[#dfd5c1] hover:border-[#9b1c22] hover:text-[#9b1c22]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${activePost.likedByMe ? 'fill-current' : ''}`} />
                    <span>
                      {tr.gallery.likes} {activePost.likesCount}
                    </span>
                  </button>
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#faf7f1] border border-[#ece4d3] text-xs sm:text-sm font-bold text-[#4e637a]">
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      {tr.gallery.comments} {activePost.comments.length}
                    </span>
                  </span>
                </div>

                {/* Share to Naver BAND + Copy Deep Link */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      openBandShare({
                        title: activePost.title,
                        summary: extractPlainTextFromContent(activePost.content),
                        params: { post: activePost.id },
                      });
                      onNotify(
                        lang === 'kr'
                          ? 'BAND 공유 창을 열었습니다.'
                          : 'Opened Naver BAND share window.',
                      );
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#03c75a] hover:bg-[#02b150] text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{lang === 'kr' ? 'BAND 공유' : 'Share to BAND'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyShareText({
                        title: activePost.title,
                        params: { post: activePost.id },
                      });
                      onNotify(
                        ok
                          ? lang === 'kr'
                            ? '제목과 링크를 복사했습니다! BAND나 카톡에 붙여넣기 하세요.'
                            : 'Copied title & link to clipboard!'
                          : lang === 'kr'
                            ? '복사에 실패했습니다.'
                            : 'Copy failed.',
                      );
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#faf7f1] hover:bg-[#efe8d8] border border-[#dfd5c1] text-[#0e2847] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{lang === 'kr' ? '링크 복사' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>

              {/* Member Discussion Comments */}
              <div className="mt-7 space-y-3">
                <h3 className="text-sm font-extrabold text-[#0e2847]">
                  {lang === 'kr'
                    ? `댓글 ${activePost.comments.length}개`
                    : `Comments (${activePost.comments.length})`}
                </h3>

                {activePost.comments.length === 0 ? (
                  <p className="py-5 text-center text-xs sm:text-sm text-[#8595a6] bg-[#faf7f1] rounded-2xl border border-[#efe8d8]">
                    {lang === 'kr'
                      ? '첫 번째 댓글을 남겨보세요!'
                      : 'Start the conversation with the first comment!'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activePost.comments.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-2xl bg-[#faf7f1] border border-[#ece4d3] px-4 py-3.5 flex items-start gap-3"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#0e2847]/12 text-[#0e2847] font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                          {getAuthorInitials(c.authorName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-xs sm:text-[13px] text-[#0e2847]">
                              {c.authorName}
                            </span>
                            {c.createdAt && (
                              <span className="text-[11px] font-medium text-[#8595a6]">
                                {formatCompactDate(c.createdAt)}
                              </span>
                            )}
                          </div>
                          <p className="text-[#263c54] mt-1 text-sm leading-relaxed whitespace-pre-line break-words">
                            {c.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleComment} className="pt-2 flex gap-2.5">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={tr.gallery.addComment}
                    className="flex-1 min-h-[46px] px-4 py-2 rounded-full bg-[#faf7f1] border border-[#dfd5c1] text-sm text-[#0e2847] placeholder:text-[#8d9cad] focus:bg-white focus:outline-none focus:border-[#0e2847] transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={submittingComment || !commentText.trim()}
                    className="min-h-[46px] px-5 rounded-full bg-[#0e2847] hover:bg-[#193a63] disabled:opacity-45 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>{tr.gallery.postComment}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULL-CANVAS EDITORIAL STUDIO COMPOSER (Create, Edit & BAND Import) */}
      <ClubPostComposer
        lang={lang}
        open={writeOpen}
        currentUser={currentUser}
        editingPost={editingPost}
        initialCategory={composerCategory}
        startWithBandImport={startBandImport}
        onClose={() => {
          setWriteOpen(false);
          setEditingPost(null);
          setStartBandImport(false);
        }}
        onSaved={async (mode) => {
          if (mode === 'create') setHubTab('club');
          await onRefresh();
          onNotify(
            mode === 'edit'
              ? lang === 'kr'
                ? '게시글이 수정되었습니다!'
                : 'Post updated!'
              : lang === 'kr'
                ? '게시글이 등록되었습니다!'
                : 'Post published!',
          );
        }}
      />
    </div>
  );
};
