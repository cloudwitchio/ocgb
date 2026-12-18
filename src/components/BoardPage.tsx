import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Heart,
  MessageCircle,
  Newspaper,
  PenSquare,
  Pin,
  RefreshCw,
  Search,
  Send,
  Star,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import {
  api,
  type BoardPost,
  type Member,
  type NewsSyncLog,
  type ProLeaderboard,
} from '../types/api';

interface BoardPageProps {
  lang: Lang;
  posts: BoardPost[];
  proLeaderboards: ProLeaderboard[];
  lastNewsSync: NewsSyncLog | null;
  currentUser: Member | null;
  initialSection?: 'news' | 'leaderboard';
  initialTourKey?: string;
  initialPostId?: string | null;
  onClearInitialPost?: () => void;
  onRefresh: () => Promise<void>;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}

type NewsFilterKey =
  | 'all'
  | 'club'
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
  proLeaderboards,
  lastNewsSync,
  currentUser,
  initialSection = 'news',
  initialTourKey = 'pga',
  initialPostId = null,
  onClearInitialPost,
  onRefresh,
  onRequireLogin,
  onNotify,
}) => {
  const tr = TRANSLATIONS[lang];
  const [activeSection, setActiveSection] = useState<'news' | 'leaderboard'>(initialSection);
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

  // New Post form
  const [newCat, setNewCat] = useState('round_review');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (initialTourKey) setActiveTourKey(initialTourKey);
  }, [initialTourKey]);

  useEffect(() => {
    if (initialPostId) {
      setActivePostId(initialPostId);
      setActiveSection('news');
      onClearInitialPost?.();
    }
  }, [initialPostId, onClearInitialPost]);

  useEffect(() => {
    setPage(1);
  }, [filter, regionFilter, query]);

  const filterTabs: { id: NewsFilterKey; labelEn: string; labelKr: string }[] = [
    { id: 'all', labelEn: 'All', labelKr: '전체' },
    { id: 'club', labelEn: 'Club Board', labelKr: '동아리 게시판' },
    { id: 'general', labelEn: 'General News', labelKr: '일반 뉴스' },
    { id: 'equipment', labelEn: 'Equipment', labelKr: '장비 뉴스' },
    { id: 'pga', labelEn: 'PGA', labelKr: 'PGA' },
    { id: 'lpga', labelEn: 'LPGA', labelKr: 'LPGA' },
    { id: 'klpga', labelEn: 'KLPGA', labelKr: 'KLPGA' },
    { id: 'kpga', labelEn: 'KPGA', labelKr: 'KPGA' },
    { id: 'dp_world', labelEn: 'DP World (EU)', labelKr: '유러피안 투어' },
  ];

  const visiblePosts = useMemo(() => {
    return posts.filter((p) => {
      let okTab = true;
      if (filter === 'club') {
        okTab = !p.isAutoNews;
      } else if (filter !== 'all') {
        okTab = p.isAutoNews && (p.newsTag || 'general') === filter;
      }

      let okRegion = true;
      if (regionFilter !== 'all' && p.isAutoNews) {
        okRegion = (p.newsLang || 'en') === regionFilter;
      } else if (regionFilter !== 'all' && !p.isAutoNews && filter !== 'club') {
        okRegion = false;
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
  }, [posts, filter, regionFilter, query]);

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

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    setPublishing(true);
    try {
      await api.createBoardPost({
        category: newCat,
        title: newTitle.trim(),
        content: newContent.trim(),
      });
      setNewTitle('');
      setNewContent('');
      setWriteOpen(false);
      await onRefresh();
      onNotify(lang === 'kr' ? '게시글이 등록되었습니다!' : 'Post published!');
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
    const catLabel =
      tr.board.categories[post.category as keyof typeof tr.board.categories] ?? post.category;
    return { label: catLabel, cls: 'bg-[#0e2847]/10 text-[#0e2847]' };
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {tr.board.title}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
            {lang === 'kr'
              ? '다음 골프 뉴스(Daum Sports) · 골프다이제스트 · 골프타임즈 · 골프저널 및 미국(MyGolfSpy · GolfWRX Pro WITB · Yahoo Sports · Golf Monthly · ESPN) 순수 골프 뉴스와 프로 투어 리더보드를 확인하세요.'
              : 'Browse daily Daum Sports Golf, KR & US full-text golf news, MyGolfSpy & GolfWRX Pro WITB headlines alongside PGA, LPGA, KPGA, KLPGA & DP World Tour leaderboards.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncNews}
            disabled={syncing}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#0e2847] bg-white hover:bg-[#0e2847] hover:text-white text-[#0e2847] text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? tr.board.syncing : tr.board.syncNews}</span>
          </button>

          {activeSection === 'news' && (
            <button
              type="button"
              onClick={() => (currentUser ? setWriteOpen(true) : onRequireLogin())}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              <PenSquare className="w-4 h-4" />
              <span>{tr.board.writePost}</span>
            </button>
          )}
        </div>
      </div>

      {/* PRIMARY SECTION SWITCHER: 1. NEWS & BOARD  |  2. TOUR LEADERBOARD */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-xl">
        <button
          type="button"
          onClick={() => setActiveSection('news')}
          className={`min-h-[54px] px-4 py-3 rounded-xl border-2 flex items-center justify-center gap-2.5 font-extrabold text-sm sm:text-[15px] transition-all cursor-pointer ${
            activeSection === 'news'
              ? 'bg-[#0c2340] text-white border-[#0c2340] shadow-md'
              : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#0e2847]'
          }`}
        >
          <Newspaper
            className={`w-5 h-5 shrink-0 ${
              activeSection === 'news' ? 'text-[#e6c98a]' : 'text-[#9b1c22]'
            }`}
          />
          <span>{lang === 'kr' ? '골프 뉴스 · 게시판' : 'Golf News & Board'}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
              activeSection === 'news'
                ? 'bg-white/15 text-[#e6c98a]'
                : 'bg-[#0e2847]/10 text-[#0e2847]'
            }`}
          >
            {posts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('leaderboard')}
          className={`min-h-[54px] px-4 py-3 rounded-xl border-2 flex items-center justify-center gap-2.5 font-extrabold text-sm sm:text-[15px] transition-all cursor-pointer ${
            activeSection === 'leaderboard'
              ? 'bg-[#9b1c22] text-white border-[#9b1c22] shadow-md'
              : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#9b1c22]'
          }`}
        >
          <Trophy
            className={`w-5 h-5 shrink-0 ${
              activeSection === 'leaderboard' ? 'text-[#f1d9a4]' : 'text-[#9b1c22]'
            }`}
          />
          <span>{lang === 'kr' ? '투어 리더보드 · 일정' : 'Tour Leaderboard & Schedule'}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
              activeSection === 'leaderboard'
                ? 'bg-white/20 text-white'
                : 'bg-[#9b1c22]/10 text-[#9b1c22]'
            }`}
          >
            {proLeaderboards.length}
          </span>
        </button>
      </div>

      {/* =====================================================================
          SECTION 1: GOLF NEWS & CLUB BULLETIN BOARD (게시판 형식)
         ===================================================================== */}
      {activeSection === 'news' && (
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
      {activeSection === 'leaderboard' && (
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
                    setActiveSection('news');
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

              {activePost.imageUrl && (
                <img
                  src={activePost.imageUrl}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="mt-5 w-full max-h-[380px] object-cover rounded-xl border border-[#e3dac9] shadow-xs"
                />
              )}

              {/* Full In-Site Article Paragraphs */}
              <div className="mt-6 space-y-4 text-[15px] sm:text-[16px] text-[#1f344d] leading-[1.8] font-normal">
                {activePost.content
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
              </div>

              {/* Action Bar + Discreet Source Link */}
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

      {/* Write Community Post Modal */}
      {writeOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setWriteOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0e2847] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-condensed font-bold text-lg tracking-wider uppercase">
                {tr.board.writeModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setWriteOpen(false)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                  {tr.board.postCategory}
                </label>
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm font-semibold text-[#0e2847]"
                >
                  <option value="round_review">{tr.board.categories.round_review}</option>
                  <option value="gear_witb">{tr.board.categories.gear_witb}</option>
                  <option value="free">{tr.board.categories.free}</option>
                  <option value="notice">{tr.board.categories.notice}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                  {tr.board.postTitle}
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                  {tr.board.postContent}
                </label>
                <textarea
                  rows={5}
                  required
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                />
              </div>
              <button
                type="submit"
                disabled={publishing}
                className="w-full min-h-[46px] rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-sm font-bold cursor-pointer"
              >
                {publishing ? '...' : tr.board.publishPost}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
