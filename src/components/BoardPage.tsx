import React, { useMemo, useState } from 'react';
import {
  BookOpen,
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
  onRefresh: () => Promise<void>;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}

type FilterKey =
  | 'all'
  | 'club'
  | 'general'
  | 'equipment'
  | 'leaderboard'
  | 'pga'
  | 'lpga'
  | 'klpga'
  | 'kpga'
  | 'dp_world';

const NEWS_TAG_META: Record<string, { en: string; kr: string; badgeClass: string }> = {
  general: { en: 'General News', kr: '일반 뉴스', badgeClass: 'bg-[#0e2847] text-white' },
  equipment: { en: 'Equipment', kr: '장비 뉴스', badgeClass: 'bg-[#9b1c22] text-white' },
  leaderboard: { en: 'Leaderboard', kr: '리더보드', badgeClass: 'bg-[#b48a3e] text-white' },
  pga: { en: 'PGA Tour', kr: 'PGA 투어', badgeClass: 'bg-[#123c73] text-white' },
  lpga: { en: 'LPGA', kr: 'LPGA', badgeClass: 'bg-[#7c2d6e] text-white' },
  klpga: { en: 'KLPGA', kr: 'KLPGA', badgeClass: 'bg-[#b8326a] text-white' },
  kpga: { en: 'KPGA', kr: 'KPGA', badgeClass: 'bg-[#1d5b4c] text-white' },
  dp_world: { en: 'DP World Tour', kr: '유러피안 투어', badgeClass: 'bg-[#2c4a6b] text-white' },
};

export const BoardPage: React.FC<BoardPageProps> = ({
  lang,
  posts,
  proLeaderboards,
  lastNewsSync,
  currentUser,
  onRefresh,
  onRequireLogin,
  onNotify,
}) => {
  const tr = TRANSLATIONS[lang];
  const [filter, setFilter] = useState<FilterKey>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | 'kr' | 'en'>('all');
  const [query, setQuery] = useState('');
  const [activeTourKey, setActiveTourKey] = useState<string>('pga');
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [writeOpen, setWriteOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [commentText, setCommentText] = useState('');

  // New Post form
  const [newCat, setNewCat] = useState('round_review');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [publishing, setPublishing] = useState(false);

  const filterTabs: { id: FilterKey; labelEn: string; labelKr: string }[] = [
    { id: 'all', labelEn: 'All', labelKr: '전체' },
    { id: 'club', labelEn: 'Club Board', labelKr: '동아리 게시판' },
    { id: 'general', labelEn: 'General News', labelKr: '일반 뉴스' },
    { id: 'equipment', labelEn: 'Equipment', labelKr: '장비 뉴스' },
    { id: 'leaderboard', labelEn: 'Tour Leaderboard', labelKr: '투어 리더보드' },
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
      } else if (filter === 'leaderboard') {
        okTab =
          p.isAutoNews &&
          ['leaderboard', 'pga', 'lpga', 'klpga', 'kpga', 'dp_world'].includes(
            p.newsTag || 'general',
          );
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

  const activePost = useMemo(
    () => posts.find((p) => p.id === activePostId) ?? null,
    [posts, activePostId],
  );

  const selectedLeaderboard = useMemo(() => {
    if (filter === 'pga' || filter === 'lpga' || filter === 'dp_world') {
      return proLeaderboards.find((lb) => lb.tourKey === filter) ?? proLeaderboards[0];
    }
    return proLeaderboards.find((lb) => lb.tourKey === activeTourKey) ?? proLeaderboards[0];
  }, [proLeaderboards, activeTourKey, filter]);

  const showLeaderboardPanel =
    proLeaderboards.length > 0 &&
    (filter === 'leaderboard' || filter === 'pga' || filter === 'lpga' || filter === 'dp_world');

  const handleOpenPost = async (post: BoardPost) => {
    setActivePostId(post.id);
    await api.incrementPostView(post.id).catch(() => undefined);
  };

  const handleSyncNews = async () => {
    setSyncing(true);
    try {
      const res = await api.syncGolfNews();
      await onRefresh();
      onNotify(
        lang === 'kr'
          ? `한국·미국 최신 골프 뉴스 및 투어 리더보드 업데이트 완료! (신규 ${res.addedCount}건)`
          : `KR & US Golf News + Pro Leaderboards synced! (${res.addedCount} new articles)`,
      );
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
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {tr.board.title}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
            {lang === 'kr'
              ? '매일 자동 수집되는 한국(골프다이제스트 코리아·골프타임즈·골프저널·조선/연합/매경 골프) 및 미국·글로벌(Yahoo Sports·Golf.com·Golf Monthly·National Club Golfer·Bunkered·ESPN PGA/LPGA) 골프 전문 기사와 프로 투어 리더보드를 우리 사이트에서 바로 읽어보세요.'
              : 'Read daily KR & US/Global full-text golf articles (Golf Digest Korea, Golf Times, Golf Journal, Yahoo Sports, Golf.com, Golf Monthly, National Club Golfer, Bunkered, ESPN PGA/LPGA) & live pro leaderboards right inside OCGB.'}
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

          <button
            type="button"
            onClick={() => (currentUser ? setWriteOpen(true) : onRequireLogin())}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <PenSquare className="w-4 h-4" />
            <span>{tr.board.writePost}</span>
          </button>
        </div>
      </div>

      {/* Auto-News Sources & Schedule Strip */}
      <div className="mb-5 rounded-xl bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 font-bold flex-wrap">
          <Newspaper className="w-4 h-4 text-[#e6c98a] shrink-0" />
          <span>{tr.board.autoScheduleBadge}</span>
          <span className="hidden md:inline text-white/40">|</span>
          <span className="hidden md:inline text-white/80 font-medium">
            골프다이제스트 · 골프타임즈 · 골프저널 · 조선/연합/매경 &bull; Yahoo Sports · Golf.com · Golf Monthly · NCG · Bunkered · ESPN PGA/LPGA
          </span>
        </div>
        {lastNewsSync && (
          <div className="flex items-center gap-1.5 text-[#e6c98a] font-semibold">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {lang === 'kr' ? '최근 수집:' : 'Last sync:'}{' '}
              {new Date(lastNewsSync.ran_at).toLocaleString(lang === 'kr' ? 'ko-KR' : 'en-US')}
            </span>
          </div>
        )}
      </div>

      {/* Category & Region Filter Card */}
      <div className="ocgb-card rounded-[11px] p-4 mb-6 space-y-3">
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => {
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  if (tab.id === 'pga' || tab.id === 'lpga' || tab.id === 'dp_world') {
                    setActiveTourKey(tab.id);
                  }
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                  isActive
                    ? tab.id === 'equipment' || tab.id === 'leaderboard'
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
          {/* Region Switcher (All / Korean / US) */}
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
                  : 'Search news, MyGolfSpy, PGA, KLPGA...'
              }
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
            />
          </div>
        </div>
      </div>

      {/* LIVE PRO TOUR LEADERBOARD WIDGET (PGA / LPGA / DP World Tour) */}
      {showLeaderboardPanel && selectedLeaderboard && (
        <div className="ocgb-card rounded-[11px] overflow-hidden mb-6">
          <div className="bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-[#e6c98a]" />
              <div>
                <div className="text-[10.5px] font-extrabold tracking-widest text-[#e6c98a] uppercase">
                  {selectedLeaderboard.tourName} &bull; {selectedLeaderboard.statusText}
                </div>
                <h2 className="font-editorial italic font-bold text-xl leading-tight">
                  {selectedLeaderboard.eventName}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {proLeaderboards.map((lb) => (
                <button
                  key={lb.tourKey}
                  type="button"
                  onClick={() => setActiveTourKey(lb.tourKey)}
                  className={`px-3 py-1.5 rounded-md text-xs font-extrabold cursor-pointer transition-colors ${
                    selectedLeaderboard.tourKey === lb.tourKey
                      ? 'bg-[#9b1c22] text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white/90'
                  }`}
                >
                  {lb.tourKey === 'pga'
                    ? 'PGA Tour'
                    : lb.tourKey === 'lpga'
                      ? 'LPGA Tour'
                      : lang === 'kr'
                        ? '유러피안 투어 (DP)'
                        : 'DP World Tour'}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto px-4 py-2">
            {selectedLeaderboard.leaders.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#55677d] font-semibold">
                {lang === 'kr'
                  ? '현재 진행 중인 공식 대회 스코어보드가 준비 중입니다.'
                  : 'Official tournament scores are currently between events.'}
              </p>
            ) : (
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#e5decb] text-[10.5px] font-bold tracking-wider text-[#55677d] uppercase">
                    <th className="py-2 w-12">POS</th>
                    <th className="py-2">{lang === 'kr' ? '선수' : 'PLAYER'}</th>
                    <th className="py-2">{lang === 'kr' ? '국가' : 'COUNTRY'}</th>
                    <th className="py-2 text-center">R1–R4</th>
                    <th className="py-2 text-right">SCORE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ede6d7]">
                  {selectedLeaderboard.leaders.map((row) => (
                    <tr key={`${selectedLeaderboard.tourKey}-${row.player}`} className="hover:bg-[#f7f2e7]/70">
                      <td className="py-2 text-xs font-extrabold text-[#0e2847]">{row.pos}</td>
                      <td className="py-2 text-sm font-bold text-[#0e2847]">{row.player}</td>
                      <td className="py-2 text-xs font-semibold text-[#55677d]">{row.country || '—'}</td>
                      <td className="py-2 text-center text-xs font-medium text-[#4a6078]">
                        {row.rounds.length > 0 ? row.rounds.join(' · ') : '—'}
                      </td>
                      <td
                        className={`py-2 text-right text-sm font-extrabold ${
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

      {/* Articles & Community Posts List */}
      {visiblePosts.length === 0 ? (
        <div className="ocgb-card rounded-xl p-12 text-center text-[#55677d] font-semibold">
          {tr.board.noPosts}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visiblePosts.map((post) => {
            const badge = getTagBadge(post);
            return (
              <article
                key={post.id}
                onClick={() => handleOpenPost(post)}
                className={`ocgb-card rounded-[11px] overflow-hidden hover:border-[#0e2847]/60 hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between ${
                  post.isPinned ? 'border-l-4 border-l-[#9b1c22]' : ''
                }`}
              >
                <div>
                  {post.imageUrl && (
                    <div className="h-44 overflow-hidden bg-[#ece5d6] relative">
                      <img
                        src={post.imageUrl}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.parentElement!.style.display = 'none';
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      {post.isPinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#9b1c22] text-white text-[10px] font-extrabold">
                          <Pin className="w-3 h-3" /> {tr.board.pinned}
                        </span>
                      )}
                      {!(post.isPinned && post.category === 'notice') && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide ${badge.cls}`}
                        >
                          {post.newsTag === 'equipment' && <Wrench className="w-3 h-3" />}
                          {badge.label}
                        </span>
                      )}
                      {post.isAutoNews && post.sourceName && (
                        <span className="px-2 py-0.5 rounded bg-[#f2ecdf] text-[#354c66] text-[10px] font-bold">
                          {post.sourceName}
                        </span>
                      )}
                      <span className="text-[11px] text-[#607388] font-semibold ml-auto">
                        {formatDate(post.publishedAt)}
                      </span>
                    </div>

                    <h3 className="text-base sm:text-[17px] font-extrabold text-[#0e2847] leading-snug line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm text-[#3d536b] line-clamp-3 leading-relaxed">
                      {post.content}
                    </p>
                  </div>
                </div>

                <div className="px-4 sm:px-5 py-3 bg-[#fbf8f0] border-t border-[#eee7d8] flex items-center justify-between text-xs text-[#55677d] font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-[#0e2847] font-bold">
                    <BookOpen className="w-3.5 h-3.5 text-[#9b1c22]" />
                    <span>{lang === 'kr' ? '사이트에서 바로 읽기' : 'Read Article Here'}</span>
                  </span>
                  <div className="flex items-center gap-3.5">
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
              </article>
            );
          })}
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
