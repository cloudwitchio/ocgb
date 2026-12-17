import React, { useMemo, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Heart,
  MessageCircle,
  Newspaper,
  PenSquare,
  Pin,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import {
  api,
  type BoardPost,
  type Member,
  type NewsSyncLog,
} from '../types/api';

interface BoardPageProps {
  lang: Lang;
  posts: BoardPost[];
  lastNewsSync: NewsSyncLog | null;
  currentUser: Member | null;
  onRefresh: () => Promise<void>;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES = ['all', 'golf_news', 'notice', 'round_review', 'gear_witb', 'free'] as const;

export const BoardPage: React.FC<BoardPageProps> = ({
  lang,
  posts,
  lastNewsSync,
  currentUser,
  onRefresh,
  onRequireLogin,
  onNotify,
}) => {
  const tr = TRANSLATIONS[lang];
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('all');
  const [query, setQuery] = useState('');
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [writeOpen, setWriteOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [commentText, setCommentText] = useState('');

  // New Post form
  const [newCat, setNewCat] = useState('round_review');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [publishing, setPublishing] = useState(false);

  const visiblePosts = useMemo(() => {
    return posts.filter((p) => {
      const okCat = category === 'all' || p.category === category;
      const q = query.trim().toLowerCase();
      const okQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [posts, category, query]);

  const activePost = useMemo(
    () => posts.find((p) => p.id === activePostId) ?? null,
    [posts, activePostId],
  );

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
          ? `최신 골프 뉴스 동기화 완료! (신규 ${res.addedCount}건 추가)`
          : `Golf news synced! (${res.addedCount} new articles added)`,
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
            {tr.board.subtitle}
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

      {/* Auto-News Cron Status Strip */}
      <div className="mb-5 rounded-xl bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 font-bold">
          <Newspaper className="w-4 h-4 text-[#e6c98a] shrink-0" />
          <span>{tr.board.autoScheduleBadge}</span>
          <span className="hidden sm:inline text-white/50">|</span>
          <span className="hidden sm:inline text-white/80 font-medium">
            ESPN Golf &bull; Golf.com &bull; Golfweek &bull; PGA Tour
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

      {/* Category Pills + Search */}
      <div className="ocgb-card rounded-[10px] p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                category === cat
                  ? cat === 'golf_news'
                    ? 'bg-[#9b1c22] text-white'
                    : 'bg-[#0e2847] text-white'
                  : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
              }`}
            >
              {tr.board.categories[cat]}
            </button>
          ))}
        </div>

        <div className="relative md:w-64">
          <Search className="w-4 h-4 text-[#5a6d82] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'kr' ? '제목, 내용 검색...' : 'Search posts or news...'}
            className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
          />
        </div>
      </div>

      {/* Posts List */}
      {visiblePosts.length === 0 ? (
        <div className="ocgb-card rounded-xl p-12 text-center text-[#55677d] font-semibold">
          {tr.board.noPosts}
        </div>
      ) : (
        <div className="space-y-3.5">
          {visiblePosts.map((post) => (
            <article
              key={post.id}
              onClick={() => handleOpenPost(post)}
              className={`ocgb-card rounded-[10px] p-4 sm:p-5 hover:border-[#0e2847]/60 hover:shadow-md transition-all cursor-pointer flex flex-col sm:flex-row gap-4 ${
                post.isPinned ? 'border-l-4 border-l-[#9b1c22]' : ''
              }`}
            >
              {post.imageUrl && (
                <img
                  src={post.imageUrl}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full sm:w-40 h-40 sm:h-28 rounded-lg object-cover shrink-0 bg-[#eee7d8]"
                />
              )}
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    {post.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#9b1c22] text-white text-[10px] font-extrabold">
                        <Pin className="w-3 h-3" /> {tr.board.pinned}
                      </span>
                    )}
                    {post.isAutoNews && (
                      <span className="px-2 py-0.5 rounded bg-[#0e2847] text-[#e6c98a] text-[10px] font-extrabold uppercase tracking-wider">
                        {tr.board.autoNewsTag}
                      </span>
                    )}
                    {!post.isAutoNews && !(post.isPinned && post.category === 'notice') && (
                      <span className="px-2 py-0.5 rounded bg-[#0e2847]/8 text-[#0e2847] text-[10.5px] font-bold">
                        {tr.board.categories[post.category as keyof typeof tr.board.categories] ??
                          post.category}
                      </span>
                    )}
                    <span className="text-xs text-[#607388] font-semibold">
                      {formatDate(post.publishedAt)}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-extrabold text-[#0e2847] leading-snug">
                    {post.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-[#3d536b] line-clamp-2 leading-relaxed">
                    {post.content}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#eee7d8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#55677d] font-semibold">
                  <span>{post.authorName}</span>
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1">
                      <Heart className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-[#9b1c22] text-[#9b1c22]' : ''}`} />
                      {post.likesCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="w-3.5 h-3.5" />
                      {post.comments.length}
                    </span>
                    {post.sourceUrl && (
                      <span className="inline-flex items-center gap-1 text-[#9b1c22] font-bold">
                        <ExternalLink className="w-3.5 h-3.5" />
                        {post.sourceName || 'Source'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Post Detail Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setActivePostId(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl p-5 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#9b1c22]">
                  <span>
                    {tr.board.categories[activePost.category as keyof typeof tr.board.categories] ??
                      activePost.category}
                  </span>
                  <span>&bull;</span>
                  <span className="text-[#5a6d82]">{formatDate(activePost.publishedAt)}</span>
                  <span>&bull;</span>
                  <span className="text-[#0e2847]">{activePost.authorName}</span>
                </div>
                <h2 className="mt-1.5 font-editorial italic font-extrabold text-2xl sm:text-3xl text-[#0e2847]">
                  {activePost.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePostId(null)}
                className="w-9 h-9 rounded-full bg-[#0e2847]/10 hover:bg-[#0e2847]/20 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5 text-[#0e2847]" />
              </button>
            </div>

            {activePost.imageUrl && (
              <img
                src={activePost.imageUrl}
                alt=""
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="mt-4 w-full max-h-72 object-cover rounded-xl border border-[#e3dac9]"
              />
            )}

            <div className="mt-4 text-sm sm:text-[15px] text-[#223954] leading-relaxed whitespace-pre-line">
              {activePost.content}
            </div>

            {activePost.sourceUrl && (
              <div className="mt-4">
                <a
                  href={activePost.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0e2847] hover:bg-[#193a63] text-white text-xs font-bold transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>
                    {tr.board.readOriginal} ({activePost.sourceName})
                  </span>
                </a>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-[#e3dac9] flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleLike(activePost.id)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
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

            {/* Comments */}
            <div className="mt-4 space-y-2.5">
              {activePost.comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg bg-white border border-[#e6decb] px-3.5 py-2.5 text-sm"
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
      )}

      {/* Write Post Modal */}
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
