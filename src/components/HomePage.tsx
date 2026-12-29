import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  Camera,
  ExternalLink,
  Film,
  Flag,
  Heart,
  Images,
  MapPin,
  MessageCircle,
  MessageSquare,
  Navigation,
  Newspaper,
  Pin,
  PlayCircle,
  Trophy,
  Users,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import {
  countImagesInContent,
  countVideosInContent,
  formatToPar,
  isVideoMediaUrl,
  type BoardPost,
  type GalleryPhoto,
  type Member,
  type NavTab,
  type ProLeaderboard,
  type Team,
  type TeamId,
  type Tournament,
} from '../types/api';
import {
  HeroCloudBottomLeft,
  HeroCloudTopLeft,
  TeamCardCloudWatermark,
} from './KoreanAccents';
import { RESULTS_2026 } from '../data/results2026';
import { TALEGA_OPENER_MEMBER_IDS, TALEGA_OPENER_META } from '../data/talegaOpener2027';
import { assetUrl } from '../utils/assetUrl';

interface HomePageProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  tournaments: Tournament[];
  photos: GalleryPhoto[];
  clubPosts: BoardPost[];
  latestNews: BoardPost[];
  proLeaderboards: ProLeaderboard[];
  onNavigate: (tab: NavTab) => void;
  onSelectTeam: (teamId: TeamId) => void;
  onOpenTournament: (tournament: Tournament) => void;
  onOpenTalegaField: () => void;
  onSelectMember: (member: Member) => void;
  onOpenClubBoard: (postId?: string) => void;
  onOpenNewsSection: (postId?: string) => void;
  onOpenTourLeaderboard: (tourKey?: string) => void;
  onOpenGalleryPhoto: (photoId?: string) => void;
}

const getHomeClubBadge = (category: string, lang: Lang) => {
  if (category === 'club_news' || category === 'notice') {
    return { label: lang === 'kr' ? '공지' : 'News', cls: 'bg-[#9b1c22] text-white' };
  }
  if (category === 'round_review') {
    return { label: lang === 'kr' ? '후기' : 'Review', cls: 'bg-[#123c73] text-white' };
  }
  if (category === 'tip') {
    return { label: lang === 'kr' ? '팁' : 'Tip', cls: 'bg-[#1b6b4a] text-white' };
  }
  if (category === 'gear_witb') {
    return { label: lang === 'kr' ? '장비' : 'Gear', cls: 'bg-[#7a4b1d] text-white' };
  }
  return { label: lang === 'kr' ? '자유' : 'Free', cls: 'bg-[#0e2847] text-white' };
};

const HOME_NEWS_TAG_LABELS: Record<string, { en: string; kr: string; cls: string }> = {
  general: { en: 'General', kr: '일반', cls: 'bg-[#0e2847] text-white' },
  equipment: { en: 'Gear', kr: '장비', cls: 'bg-[#9b1c22] text-white' },
  leaderboard: { en: 'Tour', kr: '투어', cls: 'bg-[#b48a3e] text-white' },
  pga: { en: 'PGA', kr: 'PGA', cls: 'bg-[#123c73] text-white' },
  lpga: { en: 'LPGA', kr: 'LPGA', cls: 'bg-[#7c2d6e] text-white' },
  klpga: { en: 'KLPGA', kr: 'KLPGA', cls: 'bg-[#b8326a] text-white' },
  kpga: { en: 'KPGA', kr: 'KPGA', cls: 'bg-[#1d5b4c] text-white' },
  dp_world: { en: 'DP World', kr: '유럽', cls: 'bg-[#2c4a6b] text-white' },
};

export const HomePage: React.FC<HomePageProps> = ({
  lang,
  teams,
  members,
  tournaments,
  photos,
  clubPosts,
  latestNews,
  proLeaderboards,
  onNavigate,
  onSelectTeam,
  onOpenTournament,
  onOpenTalegaField,
  onSelectMember,
  onOpenClubBoard,
  onOpenNewsSection,
  onOpenTourLeaderboard,
  onOpenGalleryPhoto,
}) => {
  const tr = TRANSLATIONS[lang];
  const [homeClubFilter, setHomeClubFilter] = useState<'all' | 'club_news' | 'reviews_tips' | 'free'>('all');
  const [homeGalleryFilter, setHomeGalleryFilter] = useState<'all' | 'tournament' | 'free'>('all');
  const [homeNewsLang, setHomeNewsLang] = useState<'all' | 'kr' | 'en'>('all');
  const [homeTourKey, setHomeTourKey] = useState<string>('pga');
  const [homeStandingMode, setHomeStandingMode] = useState<'gross' | 'net'>('gross');

  const homeClubRows = useMemo(() => {
    const filtered = clubPosts.filter((p) => {
      if (homeClubFilter === 'club_news') return p.category === 'club_news' || p.category === 'notice';
      if (homeClubFilter === 'reviews_tips') {
        return p.category === 'round_review' || p.category === 'tip' || p.category === 'gear_witb';
      }
      if (homeClubFilter === 'free') return p.category === 'free';
      return true;
    });
    return [...filtered]
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)))
      .slice(0, 8);
  }, [clubPosts, homeClubFilter]);

  const homeGalleryPhotos = useMemo(() => {
    const filtered =
      homeGalleryFilter === 'all'
        ? photos
        : photos.filter((p) => p.album === homeGalleryFilter);
    return filtered.slice(0, 4);
  }, [photos, homeGalleryFilter]);

  const homeNewsRows = useMemo(() => {
    const filtered =
      homeNewsLang === 'all'
        ? latestNews
        : latestNews.filter((n) => (n.newsLang || 'en') === homeNewsLang);
    return filtered.slice(0, 8);
  }, [latestNews, homeNewsLang]);

  const activeHomeLb = useMemo(() => {
    return (
      proLeaderboards.find((lb) => lb.tourKey === homeTourKey) ??
      proLeaderboards.find((lb) => lb.leaders.length > 0) ??
      proLeaderboards[0] ??
      null
    );
  }, [proLeaderboards, homeTourKey]);

  const formatShortDate = (iso: string) => {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return (iso || '').slice(5, 10);
      return `${d.getMonth() + 1}/${d.getDate()}`;
    } catch {
      return (iso || '').slice(5, 10);
    }
  };
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const topFivePlayers = useMemo(() => {
    const sorted = [...members].sort((a, b) => {
      if ((a.rounds > 0) !== (b.rounds > 0)) return a.rounds > 0 ? -1 : 1;
      if (a.rounds > 0 && b.rounds > 0) {
        if (homeStandingMode === 'net') {
          const aNet = a.toPar - a.handicap * a.rounds;
          const bNet = b.toPar - b.handicap * b.rounds;
          if (aNet !== bNet) return aNet - bNet;
        } else if (a.toPar !== b.toPar) {
          return a.toPar - b.toPar;
        }
      }
      return a.handicap - b.handicap || a.name.localeCompare(b.name);
    });
    return sorted.slice(0, 5);
  }, [members, homeStandingMode]);
  const upcomingTournament =
    tournaments.find((t) => t.status === 'upcoming') ?? tournaments[0];
  const completed2027 = tournaments
    .filter((t) => t.number > 0 && t.status === 'completed')
    .sort((a, b) => a.number - b.number);
  const recentTournament2027 =
    completed2027.length > 0 ? completed2027[completed2027.length - 1] : null;
  const recentChampTeam = recentTournament2027?.teamChampionId
    ? teamMap.get(recentTournament2027.teamChampionId) ?? teams[0]
    : null;
  const latestResult2026 =
    RESULTS_2026.length > 0 ? RESULTS_2026[RESULTS_2026.length - 1] : null;

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#d8cebc] bg-[#f8f4ea]">
        <div
          className="absolute inset-0 bg-cover bg-no-repeat"
          style={{
            backgroundImage: `url('${assetUrl('/assets/hero-golf-coast.jpg')}')`,
            backgroundPosition: 'right 74%',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-[#f8f4ea]/78 md:bg-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 hidden md:block"
          style={{
            background:
              'linear-gradient(90deg, rgba(248,244,234,0.97) 0%, rgba(248,244,234,0.92) 34%, rgba(248,244,234,0.62) 53%, rgba(248,244,234,0.12) 70%, rgba(248,244,234,0.0) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#f8f4ea]/60 to-transparent"
          aria-hidden="true"
        />

        <HeroCloudTopLeft className="pointer-events-none hidden md:block absolute top-4 left-0 w-44 opacity-85" />
        <HeroCloudBottomLeft className="pointer-events-none hidden sm:block absolute -bottom-1 left-0 w-56 lg:w-64" />

        <div className="relative max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12 lg:py-14">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6 md:gap-8 lg:gap-10 max-w-[840px]">
            {/* Official Full OCGB Logo */}
            <div className="flex flex-col items-center shrink-0 md:pl-1">
              <img
                src={assetUrl('/assets/logo-ocgb-full.png')}
                alt="OCGB Korean Golf League Official Logo"
                className="w-[175px] sm:w-[205px] lg:w-[225px] h-auto object-contain drop-shadow-[0_4px_12px_rgba(14,40,71,0.14)]"
              />
            </div>

            <div className="hidden md:block w-px self-stretch my-2 bg-[#0e2847]/20 shrink-0" />

            {/* Editorial Headline */}
            <div className="max-w-[490px]">
              <h1 className="font-editorial italic font-extrabold text-[42px] sm:text-[52px] lg:text-[58px] leading-[1.02] tracking-[-0.01em]">
                <span className="block text-[#0e2847]">{tr.hero.line1}</span>
                <span className="block text-[#9b1c22]">{tr.hero.line2}</span>
              </h1>
              <p className="mt-4 text-[12px] sm:text-[13px] font-extrabold tracking-[0.14em] text-[#0e2847] uppercase">
                {tr.hero.subtitle}
              </p>
              <p className="mt-2.5 text-[14px] sm:text-[15px] leading-[1.62] text-[#1e334d] font-medium">
                {tr.hero.desc}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="inline-block w-10 h-[3px] bg-[#9b1c22] rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2025 SEASON OVERVIEW SECTION */}
      <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <h2 className="text-[20px] sm:text-[24px] font-extrabold tracking-[0.04em] text-[#0e2847] uppercase">
              {tr.overview.title}
            </h2>
            <span className="hidden sm:inline-block w-8 h-px bg-[#b8ad99]" />
            <p className="text-[11px] sm:text-[11.5px] font-bold tracking-[0.12em] text-[#334b66] uppercase">
              {tr.overview.meta}
            </p>
          </div>

          <div className="flex items-center gap-1">
            <div className="ribbon-skew-right bg-gradient-to-r from-[#8d171d] to-[#a72026] text-white px-5 py-1.5 text-[11.5px] font-extrabold tracking-[0.12em] uppercase shadow-sm">
              {tr.overview.seasonBadge}
            </div>
            <div className="hidden sm:flex items-center gap-[3px] pl-0.5" aria-hidden="true">
              <span className="w-[3px] h-6 bg-[#9b1c22]/85 -skew-x-[20deg]" />
              <span className="w-[3px] h-6 bg-[#9b1c22]/60 -skew-x-[20deg]" />
              <span className="w-[3px] h-6 bg-[#9b1c22]/35 -skew-x-[20deg]" />
            </div>
          </div>
        </div>

        {/* 3-Column Bento Dashboard */}
        <div className="grid grid-cols-1 lg:grid-cols-[0.98fr_1.22fr_1.05fr] gap-4 items-stretch">
          {/* CARD 1: TEAM STANDINGS */}
          <div className="ocgb-card rounded-[7px] overflow-hidden flex flex-col">
            <div className="h-[44px] bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onNavigate('leaderboard')}
                className="flex items-center gap-2 whitespace-nowrap group cursor-pointer hover:text-[#e2c685] transition-colors"
              >
                <Trophy className="w-4 h-4 text-[#e2c685] shrink-0" />
                <h3 className="font-condensed font-bold text-[16.5px] tracking-[0.06em] uppercase">
                  {tr.overview.teamStandings}
                </h3>
                <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
              <span className="text-[9.5px] font-semibold tracking-[0.11em] text-white/75 uppercase whitespace-nowrap">
                {tr.overview.regularSeason}
              </span>
            </div>

            <div className="flex-1 px-3 py-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e5decb] text-[10.5px] font-bold tracking-[0.08em] text-[#55677d] uppercase">
                    <th className="py-2 pl-1.5 w-8">#</th>
                    <th className="py-2">{tr.overview.colTeam}</th>
                    <th className="py-2 text-center w-8">{lang === 'kr' ? '승' : 'W'}</th>
                    <th className="py-2 text-center w-8">{lang === 'kr' ? '패' : 'L'}</th>
                    <th className="py-2 text-center w-8">{lang === 'kr' ? '무' : 'T'}</th>
                    <th className="py-2 pr-1.5 text-right w-11">{tr.overview.colPts}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ede6d7]">
                  {teams.map((team) => (
                    <tr
                      key={team.id}
                      onClick={() => onSelectTeam(team.id)}
                      className="group hover:bg-[#f4eee0]/80 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 pl-1.5">
                        {team.rank === 1 && team.points > 0 ? (
                          <span className="inline-flex items-center justify-center w-6 h-5 rounded-[3px] bg-[#9b1c22] text-white text-[12px] font-extrabold">
                            {team.rank}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 text-[13px] font-bold text-[#19304d]">
                            {team.rank}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={team.emblem}
                            alt={team.name}
                            className="w-8 h-7 object-contain shrink-0 transition-transform group-hover:scale-110"
                          />
                          <span className="text-[13.5px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] transition-colors whitespace-nowrap">
                            {lang === 'kr' ? `${team.koreanName} (${team.name.split(' ')[1]})` : team.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 text-center text-[13px] font-semibold text-[#1a324f]">
                        {team.wins}
                      </td>
                      <td className="py-2.5 text-center text-[13px] font-semibold text-[#1a324f]">
                        {team.losses}
                      </td>
                      <td className="py-2.5 text-center text-[13px] font-semibold text-[#1a324f]">
                        {team.ties}
                      </td>
                      <td
                        className={`py-2.5 pr-1.5 text-right text-[14.5px] font-extrabold ${
                          team.rank === 1 && team.points > 0 ? 'text-[#9b1c22]' : 'text-[#0e2847]'
                        }`}
                      >
                        {team.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* CARD 2: INDIVIDUAL STANDINGS (GROSS / NET) */}
          <div className="ocgb-card rounded-[7px] overflow-hidden flex flex-col">
            <div className="h-[44px] bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-3 sm:px-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onNavigate('leaderboard')}
                className="flex items-center gap-1.5 sm:gap-2 min-w-0 group cursor-pointer hover:text-[#e2c685] transition-colors"
              >
                <Flag className="w-4 h-4 text-[#e2c685] shrink-0" />
                <h3 className="font-condensed font-bold text-[15px] sm:text-[16.5px] tracking-[0.05em] uppercase truncate">
                  {tr.overview.individualStandings}
                </h3>
                <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
              <div className="inline-flex items-center rounded bg-white/10 p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setHomeStandingMode('gross')}
                  className={`px-2 py-0.5 rounded-[3px] text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                    homeStandingMode === 'gross'
                      ? 'bg-[#9b1c22] text-white shadow-xs'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  Gross
                </button>
                <button
                  type="button"
                  onClick={() => setHomeStandingMode('net')}
                  className={`px-2 py-0.5 rounded-[3px] text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                    homeStandingMode === 'net'
                      ? 'bg-[#1b6b4a] text-white shadow-xs'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  Net
                </button>
              </div>
            </div>

            <div className="flex-1 px-3 py-2 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e5decb] text-[10px] font-bold tracking-[0.07em] text-[#55677d] uppercase">
                    <th className="py-2 pl-1 w-7">#</th>
                    <th className="py-2">{tr.overview.colPlayer}</th>
                    <th className="py-2">{tr.overview.colTeam}</th>
                    <th className="py-2 text-center">
                      {homeStandingMode === 'net' ? 'HCP' : tr.overview.colRounds}
                    </th>
                    <th className="py-2 text-center">
                      {homeStandingMode === 'net'
                        ? lang === 'kr'
                          ? '넷 합계'
                          : 'NET'
                        : lang === 'kr'
                          ? '그로스'
                          : 'GROSS'}
                    </th>
                    <th className="py-2 pr-1 text-right">{tr.overview.colToPar}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ede6d7]">
                  {topFivePlayers.map((player, idx) => {
                    const team = player.teamId ? teamMap.get(player.teamId) : undefined;
                    const displayRank = idx + 1;
                    const netTotal =
                      player.rounds > 0
                        ? Number((player.total - player.handicap * player.rounds).toFixed(1))
                        : 0;
                    const netToPar =
                      player.rounds > 0
                        ? Number((player.toPar - player.handicap * player.rounds).toFixed(1))
                        : 0;
                    const activeToPar = homeStandingMode === 'net' ? netToPar : player.toPar;
                    const formattedNetToPar =
                      netToPar === 0 ? 'E' : netToPar > 0 ? `+${netToPar}` : `${netToPar}`;
                    return (
                      <tr
                        key={player.id}
                        onClick={() => onSelectMember(player)}
                        className="group hover:bg-[#f4eee0]/80 transition-colors cursor-pointer"
                      >
                        <td className="py-2 pl-1">
                          {displayRank === 1 && player.rounds > 0 ? (
                            <span
                              className={`inline-flex items-center justify-center w-5 h-5 rounded-[3px] text-white text-[11.5px] font-extrabold ${
                                homeStandingMode === 'net' ? 'bg-[#1b6b4a]' : 'bg-[#9b1c22]'
                              }`}
                            >
                              {displayRank}
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-5 text-[12.5px] font-bold text-[#19304d]">
                              {displayRank}
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-1 text-[13px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] transition-colors whitespace-nowrap">
                          {player.name}
                        </td>
                        <td className="py-2 pr-1">
                          {team ? (
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <img
                                src={team.emblem}
                                alt={team.name}
                                className="w-5 h-5 object-contain shrink-0"
                              />
                              <span className="text-[11.5px] font-medium text-[#3b4f67]">
                                {lang === 'kr' ? team.koreanName : team.name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] font-bold text-[#8a6a2a] whitespace-nowrap">
                              {lang === 'kr' ? '팀 미정' : 'TBD'}
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-center text-[12.5px] font-semibold text-[#233b57] tabular-nums">
                          {homeStandingMode === 'net' ? player.handicap.toFixed(1) : player.rounds}
                        </td>
                        <td className="py-2 text-center text-[12.5px] font-bold text-[#0e2847] tabular-nums">
                          {homeStandingMode === 'net' ? netTotal : player.total}
                        </td>
                        <td
                          className={`py-2 pr-1 text-right text-[13.5px] font-extrabold whitespace-nowrap tabular-nums ${
                            player.rounds > 0 && activeToPar < 0
                              ? homeStandingMode === 'net'
                                ? 'text-[#1b6b4a]'
                                : 'text-[#9b1c22]'
                              : 'text-[#0e2847]'
                          }`}
                        >
                          {player.rounds > 0
                            ? homeStandingMode === 'net'
                              ? formattedNetToPar
                              : formatToPar(player.toPar)
                            : '0'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* CARD 3: UPCOMING TOURNAMENT */}
          {upcomingTournament && (
            <div className="ocgb-card rounded-[7px] overflow-hidden flex flex-col">
              <div className="h-[44px] bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 whitespace-nowrap min-w-0">
                  <Calendar className="w-4 h-4 text-[#e2c685] shrink-0" />
                  <h3 className="font-condensed font-bold text-[16.5px] tracking-[0.06em] uppercase truncate">
                    {tr.overview.upcomingTournament}
                  </h3>
                </div>
                {upcomingTournament.id === 't1-talega' && (
                  <button
                    type="button"
                    onClick={onOpenTalegaField}
                    className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#9b1c22] hover:bg-[#b5252c] text-white text-[10px] font-extrabold tracking-wide cursor-pointer transition-colors"
                  >
                    <Users className="w-3 h-3 text-[#f5dda4]" />
                    <span>
                      {lang === 'kr'
                        ? `확정 ${TALEGA_OPENER_MEMBER_IDS.length}명 (7조)`
                        : `${TALEGA_OPENER_MEMBER_IDS.length} Confirmed`}
                    </span>
                  </button>
                )}
              </div>

              <div className="relative flex-1 min-h-[168px] overflow-hidden group">
                <img
                  src={upcomingTournament.image}
                  alt={upcomingTournament.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(10,27,49,0.12) 0%, rgba(10,27,49,0.38) 45%, rgba(8,22,40,0.88) 100%)',
                  }}
                />

                <div className="absolute inset-x-0 bottom-0 p-3.5 flex items-end justify-between gap-3">
                  <div className="text-white min-w-0">
                    <p className="text-[10px] font-extrabold tracking-[0.14em] text-[#e6d5ad] uppercase">
                      {tr.overview.tournamentNum} #{upcomingTournament.number}
                    </p>
                    <h4 className="font-editorial italic font-bold text-[23px] sm:text-[25px] leading-[1.1] text-white drop-shadow-sm truncate">
                      {lang === 'kr' ? upcomingTournament.nameKr : upcomingTournament.name}
                    </h4>
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-white/90">
                      <MapPin className="w-3 h-3 text-[#e6c98a] shrink-0" />
                      <span className="truncate">
                        {upcomingTournament.course} &nbsp;|&nbsp; {upcomingTournament.teeTime}
                      </span>
                    </p>
                  </div>

                  <div className="shrink-0 bg-white/95 rounded-[5px] px-2.5 py-1.5 text-center shadow-md border border-white min-w-[54px]">
                    <div className="text-[9px] font-extrabold tracking-[0.1em] text-[#50647c] uppercase leading-tight">
                      {upcomingTournament.dayOfWeek}
                    </div>
                    <div className="text-[11px] font-extrabold tracking-[0.06em] text-[#0e2847] uppercase leading-tight">
                      {upcomingTournament.month}
                    </div>
                    <div className="text-[22px] font-black text-[#0e2847] leading-none mt-0.5">
                      {upcomingTournament.day}
                    </div>
                  </div>
                </div>
              </div>

              {upcomingTournament.id === 't1-talega' && (
                <div className="bg-[#eefaf3] border-t border-[#cbe9d6] px-3 py-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onOpenTalegaField}
                    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0c6b37] hover:text-[#084c27] transition-colors cursor-pointer truncate"
                  >
                    <Users className="w-3.5 h-3.5 text-[#03c75a] shrink-0" />
                    <span className="truncate">
                      {lang === 'kr'
                        ? `1월 Talega 출전 명단 보기 (${TALEGA_OPENER_MEMBER_IDS.length}명 · 4팀)`
                        : `View Official 28-Player Opener Field`}
                    </span>
                    <ArrowRight className="w-3 h-3 shrink-0" />
                  </button>
                  <a
                    href={TALEGA_OPENER_META.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-[#0e2847] text-[#0e2847] hover:text-white border border-[#b7e4c7] text-[10px] font-extrabold transition-colors"
                  >
                    <Navigation className="w-2.5 h-2.5" />
                    <span>{lang === 'kr' ? '길찾기' : 'Maps'}</span>
                  </a>
                </div>
              )}

              <div className="bg-[#fbf8f1] border-t border-[#e3dac9] px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="grid grid-cols-3 gap-2 flex-1 text-[9.5px] leading-[1.2] font-semibold text-[#233a56] whitespace-pre-line">
                  <div className="flex items-center gap-1.5">
                    <Flag className="w-3.5 h-3.5 text-[#0e2847] shrink-0" />
                    <span>{tr.overview.holesStroke}</span>
                  </div>
                  <div className="flex items-center gap-1.5 border-l border-[#e3dac9] pl-2">
                    <Users className="w-3.5 h-3.5 text-[#0e2847] shrink-0" />
                    <span>{tr.overview.fullLeague}</span>
                  </div>
                  <div className="flex items-center gap-1.5 border-l border-[#e3dac9] pl-2">
                    <Trophy className="w-3.5 h-3.5 text-[#0e2847] shrink-0" />
                    <span>{tr.overview.teamIndPts}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenTournament(upcomingTournament)}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-[4px] bg-gradient-to-b from-[#a02026] to-[#83151a] hover:from-[#b3252c] hover:to-[#92181e] text-white text-[11px] font-bold tracking-wide shadow-xs transition-all cursor-pointer"
                >
                  <span>{tr.overview.viewDetails}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RECENT RESULTS HORIZONTAL STRIP (Automatically tracks latest Result record) */}
        {(recentTournament2027 || latestResult2026) && (
          <div className="mt-5 ocgb-card rounded-[7px] overflow-hidden flex flex-col lg:flex-row items-stretch lg:items-center justify-between">
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="lg:ribbon-tab-left bg-gradient-to-r from-[#0b223e] to-[#123157] hover:from-[#123157] hover:to-[#1a406e] text-white px-5 lg:pr-9 py-3.5 flex items-center gap-2.5 shrink-0 cursor-pointer transition-colors"
            >
              <Flag className="w-4 h-4 text-[#e2c685] fill-[#e2c685]/20" />
              <span className="font-condensed font-bold text-[16px] tracking-[0.09em] uppercase whitespace-nowrap">
                {tr.overview.recentResults}
              </span>
            </button>

            {recentTournament2027 && recentChampTeam ? (
              <div className="flex-1 flex flex-col md:flex-row md:items-center justify-around divide-y md:divide-y-0 md:divide-x divide-[#e4dccb] px-4 py-2.5 lg:py-2 min-w-0">
                <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:pr-5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#b48a3e]/15 flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4 text-[#a97d2d]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9.5px] font-extrabold tracking-[0.12em] text-[#5d6f84] uppercase">
                      {`${tr.overview.tournamentNum} #${recentTournament2027.number}`}
                    </p>
                    <p className="text-[14px] font-extrabold text-[#0e2847] md:whitespace-nowrap truncate">
                      {lang === 'kr' ? recentTournament2027.nameKr : recentTournament2027.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:px-5 flex-wrap sm:flex-nowrap md:whitespace-nowrap">
                  <img
                    src={recentChampTeam.emblem}
                    alt={recentChampTeam.name}
                    className="w-8 h-8 object-contain shrink-0"
                  />
                  <span className="text-[10px] font-extrabold tracking-[0.1em] text-[#5d6f84] uppercase">
                    {tr.overview.teamChampion}
                  </span>
                  <span className="text-[14.5px] font-extrabold text-[#0e2847]">
                    {lang === 'kr' ? recentChampTeam.koreanName : recentChampTeam.name}
                  </span>
                </div>

                {recentTournament2027.individualChampion && (
                  <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:pl-5 flex-wrap sm:flex-nowrap md:whitespace-nowrap">
                    <div className="w-8 h-8 rounded-full bg-[#b48a3e]/15 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4 text-[#a97d2d]" />
                    </div>
                    <span className="text-[10px] font-extrabold tracking-[0.1em] text-[#5d6f84] uppercase">
                      {tr.overview.indChampion}
                    </span>
                    <span className="text-[14.5px] font-extrabold text-[#0e2847]">
                      {recentTournament2027.individualChampion.name}{' '}
                      <span className="text-[#9b1c22]">
                        ({formatToPar(recentTournament2027.individualChampion.toPar)})
                      </span>
                    </span>
                  </div>
                )}
              </div>
            ) : (
              latestResult2026 && (
                <div className="flex-1 flex flex-col md:flex-row md:items-center justify-around divide-y md:divide-y-0 md:divide-x divide-[#e4dccb] px-4 py-2.5 lg:py-2 min-w-0">
                  <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:pr-4 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#b48a3e]/15 flex items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4 text-[#a97d2d]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9.5px] font-extrabold tracking-[0.12em] text-[#5d6f84] uppercase truncate">
                        {lang === 'kr' ? latestResult2026.dateLabelKr : latestResult2026.dateLabelEn}
                      </p>
                      <p className="text-[13.5px] font-extrabold text-[#0e2847] truncate max-w-[260px]">
                        {lang === 'kr' ? latestResult2026.courseKr : latestResult2026.courseEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:px-4 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#9b1c22]/12 flex items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4 text-[#9b1c22]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9.5px] font-extrabold tracking-[0.1em] text-[#5d6f84] uppercase truncate">
                        {lang === 'kr'
                          ? latestResult2026.awards.slot1TitleKr
                          : latestResult2026.awards.slot1TitleEn}
                      </p>
                      <p className="text-[14px] font-extrabold text-[#0e2847] whitespace-nowrap">
                        {latestResult2026.awards.slot1Player}{' '}
                        <span className="text-[#9b1c22] text-xs font-extrabold">
                          ({latestResult2026.matchPlay
                            ? `${latestResult2026.matchPlay.teamATotal} : ${latestResult2026.matchPlay.teamBTotal}`
                            : latestResult2026.awards.slot1Score})
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:pl-4 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#b48a3e]/15 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4 text-[#a97d2d]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9.5px] font-extrabold tracking-[0.1em] text-[#5d6f84] uppercase truncate">
                        {lang === 'kr'
                          ? latestResult2026.awards.slot3TitleKr
                          : latestResult2026.awards.slot3TitleEn}
                      </p>
                      <p className="text-[13.5px] font-extrabold text-[#0e2847] truncate max-w-[220px]">
                        {latestResult2026.awards.slot3Player}
                      </p>
                    </div>
                  </div>
                </div>
              )
            )}

            <div className="px-4 pb-3 lg:pb-0 lg:py-2 lg:pl-2 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('results')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] border border-[#0e2847]/70 bg-white hover:bg-[#0e2847] hover:text-white text-[#0e2847] text-[12px] font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{tr.overview.viewAllResults}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* HOME SECTION: SPLIT COMMUNITY — 1. CLUB BOARD (Daily Golf News Bulletin Style) & 2. PHOTO GALLERY (Adaptive Bento Overlay Grid) */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5 items-stretch">
          {/* LEFT: CLUB BOARD (COMPACT 1-LINE BULLETIN LIST MATCHING DAILY GOLF NEWS) */}
          <div className="ocgb-card rounded-[9px] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenClubBoard()}
                className="flex items-center gap-2 group cursor-pointer hover:text-[#e2c685] transition-colors text-left"
              >
                <MessageSquare className="w-4 h-4 text-[#e2c685] shrink-0" />
                <h3 className="font-condensed font-bold text-[17px] tracking-[0.06em] uppercase">
                  {lang === 'kr' ? '동호회 게시판' : 'CLUB BOARD'}
                </h3>
                <ArrowRight className="w-4 h-4 text-[#e2c685] opacity-75 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: lang === 'kr' ? '전체' : 'All' },
                    { id: 'club_news', label: lang === 'kr' ? '공지' : 'News' },
                    { id: 'reviews_tips', label: lang === 'kr' ? '후기·팁' : 'Reviews' },
                    { id: 'free', label: lang === 'kr' ? '자유' : 'Free' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={homeClubFilter === opt.id}
                    onClick={() => setHomeClubFilter(opt.id)}
                    className={`px-2.5 py-0.5 rounded text-[11px] font-extrabold transition-colors cursor-pointer ${
                      homeClubFilter === opt.id
                        ? 'bg-[#9b1c22] text-white'
                        : 'bg-white/12 text-white/80 hover:bg-white/22'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {homeClubRows.length === 0 ? (
              <div className="flex-1 py-10 px-4 text-center flex flex-col items-center justify-center gap-2.5">
                <p className="text-sm text-[#55677d] font-semibold">
                  {lang === 'kr'
                    ? '등록된 게시글이 없습니다.'
                    : 'No club posts in this category yet.'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenClubBoard()}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9b1c22] hover:text-[#0e2847] transition-colors cursor-pointer"
                >
                  <span>{lang === 'kr' ? '글 작성하러 가기 →' : 'Write a post →'}</span>
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-between">
                <div className="divide-y divide-[#ede6d7]">
                  {homeClubRows.map((post) => {
                    const badge = getHomeClubBadge(post.category, lang);
                    const photoCount = countImagesInContent(post.content) || (post.imageUrl ? 1 : 0);
                    const videoCount = countVideosInContent(post.content);
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => onOpenClubBoard(post.id)}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#f5efe2]/85 transition-colors cursor-pointer flex items-center gap-2.5 group"
                      >
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase shrink-0 min-w-[46px] text-center ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span className="flex-1 min-w-0 flex items-center gap-1.5">
                          {post.isPinned && <Pin className="w-3 h-3 text-[#9b1c22] shrink-0" />}
                          <span className="text-[13.5px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] truncate">
                            {post.title}
                          </span>
                          {photoCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#0e2847]/8 text-[#0e2847] text-[10px] font-extrabold shrink-0">
                              <Images className="w-2.5 h-2.5 text-[#9b1c22]" />
                              <span>{photoCount}</span>
                            </span>
                          )}
                          {videoCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#9b1c22]/10 text-[#9b1c22] text-[10px] font-extrabold shrink-0">
                              <Film className="w-2.5 h-2.5" />
                              <span>{videoCount}</span>
                            </span>
                          )}
                          {post.comments.length > 0 && (
                            <span className="text-[11px] font-extrabold text-[#9b1c22] shrink-0">
                              [{post.comments.length}]
                            </span>
                          )}
                        </span>
                        <span className="hidden sm:inline-block text-[11px] font-semibold text-[#5a6f86] shrink-0 max-w-[115px] truncate">
                          {post.authorName}
                        </span>
                        <span className="text-[11px] font-bold text-[#75889c] shrink-0 tabular-nums w-9 text-right">
                          {formatShortDate(post.publishedAt)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {homeClubRows.length <= 4 && (
                  <button
                    type="button"
                    onClick={() => onOpenClubBoard()}
                    className="mx-4 my-3 px-3.5 py-2.5 rounded-lg border border-dashed border-[#d9ceb9] bg-[#faf7f0]/80 hover:border-[#9b1c22]/60 hover:bg-[#f7f1e3] text-xs font-bold text-[#5a6f86] hover:text-[#9b1c22] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate">
                      {lang === 'kr'
                        ? '새 라운드 후기, 골프 팁이나 동호회 소식을 공유해 보세요'
                        : 'Share a new round review, golf tip, or club announcement'}
                    </span>
                    <span className="font-extrabold text-[#9b1c22] shrink-0">
                      {lang === 'kr' ? '글쓰기 →' : 'Write →'}
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="px-4 py-2.5 bg-[#faf6ed] border-t border-[#e7dfd0] flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#5a6f86] truncate">
                {lang === 'kr' ? `총 ${clubPosts.length}건` : `${clubPosts.length} posts`}
                <span className="hidden sm:inline">
                  {lang === 'kr'
                    ? ' · 사진 중간 삽입 · 실시간 미리보기'
                    : ' · Inline photos & live preview'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onOpenClubBoard()}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9b1c22] hover:text-[#0e2847] transition-colors cursor-pointer shrink-0"
              >
                <span>{lang === 'kr' ? '게시판 전체 보기' : 'View All Board'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* RIGHT: LATEST PHOTO GALLERY (ADAPTIVE BENTO OVERLAY TILES — ZERO EMPTY SLOTS) */}
          <div className="ocgb-card rounded-[9px] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-[#87171c] to-[#a62228] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenGalleryPhoto()}
                className="flex items-center gap-2 group cursor-pointer hover:text-[#f5dda4] transition-colors text-left"
              >
                <Camera className="w-4 h-4 text-[#f5dda4] shrink-0" />
                <h3 className="font-condensed font-bold text-[17px] tracking-[0.06em] uppercase">
                  {lang === 'kr' ? '포토 갤러리' : 'PHOTO GALLERY'}
                </h3>
                <ArrowRight className="w-4 h-4 text-[#f5dda4] opacity-75 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: lang === 'kr' ? '전체' : 'All' },
                    { id: 'tournament', label: lang === 'kr' ? '토너먼트' : 'Tour' },
                    { id: 'free', label: lang === 'kr' ? '자유' : 'Free' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={homeGalleryFilter === opt.id}
                    onClick={() => setHomeGalleryFilter(opt.id)}
                    className={`px-2.5 py-0.5 rounded text-[11px] font-extrabold transition-colors cursor-pointer ${
                      homeGalleryFilter === opt.id
                        ? 'bg-[#0c2340] text-[#f5dda4]'
                        : 'bg-white/15 text-white/85 hover:bg-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {homeGalleryPhotos.length === 0 ? (
              <div className="flex-1 py-10 px-5 text-center flex flex-col items-center justify-center gap-2 bg-[#fcfaf4]">
                <Camera className="w-7 h-7 text-[#9aa8b8]" />
                <p className="text-sm font-semibold text-[#55677d]">
                  {lang === 'kr'
                    ? '등록된 갤러리 사진이 없습니다.'
                    : 'No gallery photos in this album yet.'}
                </p>
              </div>
            ) : (
              <div
                className={`flex-1 p-3 grid gap-2.5 bg-[#fcfaf4] ${
                  homeGalleryPhotos.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {homeGalleryPhotos.map((photo, idx) => {
                  const albumLabel =
                    photo.album === 'tournament'
                      ? tr.gallery.albums.tournament
                      : tr.gallery.albums.free;
                  const isBentoHero = homeGalleryPhotos.length === 3 && idx === 0;
                  const aspectCls =
                    homeGalleryPhotos.length === 1
                      ? 'aspect-[16/9]'
                      : homeGalleryPhotos.length === 2
                        ? 'aspect-[4/3]'
                        : isBentoHero
                          ? 'col-span-2 aspect-[16/8]'
                          : 'aspect-[16/10]';

                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => onOpenGalleryPhoto(photo.id)}
                      className={`group relative rounded-[8px] overflow-hidden bg-[#101c2d] border border-[#e3dac9] hover:border-[#9b1c22]/70 shadow-2xs hover:shadow-md transition-all cursor-pointer text-left ${aspectCls}`}
                    >
                      {isVideoMediaUrl(photo.imageUrl) ? (
                        <div className="w-full h-full bg-gradient-to-br from-[#0c2340] to-[#1a3e6b] flex items-center justify-center">
                          <PlayCircle className="w-10 h-10 text-[#f5dda4]" />
                        </div>
                      ) : (
                        <img
                          src={photo.imageUrl}
                          alt={lang === 'kr' ? photo.titleKr : photo.titleEn}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.opacity = '0.2';
                          }}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#071324]/90 via-[#071324]/20 to-transparent" />

                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#0e2847]/80 text-white text-[9px] font-extrabold uppercase tracking-wider backdrop-blur-xs">
                        {albumLabel}
                      </span>

                      {(photo.images?.length ?? 1) > 1 && (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/70 text-white text-[9.5px] font-extrabold backdrop-blur-xs">
                          <Images className="w-2.5 h-2.5 text-[#f5dda4]" />
                          <span>{photo.images?.length}</span>
                        </span>
                      )}

                      <div className="absolute inset-x-0 bottom-0 p-2.5 text-white">
                        <h4 className="text-[12.5px] font-extrabold leading-tight line-clamp-1 group-hover:text-[#f5dda4] transition-colors">
                          {lang === 'kr' ? photo.titleKr : photo.titleEn}
                        </h4>
                        <div className="mt-0.5 flex items-center justify-between text-[10px] font-semibold text-white/80">
                          <span className="truncate pr-1.5">{photo.photographer}</span>
                          <span className="inline-flex items-center gap-1.5 shrink-0">
                            <span className="inline-flex items-center gap-0.5">
                              <Heart className="w-2.5 h-2.5 text-[#f5a3a7]" />
                              {photo.likesCount}
                            </span>
                            <span className="inline-flex items-center gap-0.5">
                              <MessageCircle className="w-2.5 h-2.5" />
                              {photo.comments.length}
                            </span>
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="px-4 py-2.5 bg-[#faf6ed] border-t border-[#e7dfd0] flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#5a6f86]">
                {lang === 'kr' ? `총 ${photos.length}개 앨범` : `${photos.length} photo posts`}
              </span>
              <button
                type="button"
                onClick={() => onOpenGalleryPhoto()}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9b1c22] hover:text-[#0e2847] transition-colors cursor-pointer shrink-0"
              >
                <span>{lang === 'kr' ? '포토 갤러리 전체 보기' : 'View Full Gallery'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* SEPARATE HOME EXPOSURE: 1. DAILY GOLF NEWS (BULLETIN BOARD) & 2. PRO TOUR LEADERBOARD */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-5 items-stretch">
          {/* HOME SECTION A: LATEST GOLF NEWS (BULLETIN LIST) */}
          <div className="ocgb-card rounded-[9px] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenNewsSection()}
                className="flex items-center gap-2 group cursor-pointer hover:text-[#e2c685] transition-colors text-left"
              >
                <Newspaper className="w-4 h-4 text-[#e2c685] shrink-0" />
                <h3 className="font-condensed font-bold text-[17px] tracking-[0.06em] uppercase">
                  {lang === 'kr' ? '최신 골프 뉴스 게시판' : 'DAILY GOLF NEWS'}
                </h3>
                <ArrowRight className="w-4 h-4 text-[#e2c685] opacity-75 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: lang === 'kr' ? '전체' : 'All' },
                    { id: 'kr', label: lang === 'kr' ? '한국' : 'KR' },
                    { id: 'en', label: lang === 'kr' ? '미국' : 'US' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHomeNewsLang(opt.id)}
                    className={`px-2.5 py-0.5 rounded text-[11px] font-extrabold transition-colors cursor-pointer ${
                      homeNewsLang === opt.id
                        ? 'bg-[#9b1c22] text-white'
                        : 'bg-white/12 text-white/80 hover:bg-white/22'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 divide-y divide-[#ede6d7]">
              {homeNewsRows.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#55677d] font-semibold">
                  {lang === 'kr' ? '표시할 뉴스가 없습니다.' : 'No golf news available yet.'}
                </p>
              ) : (
                homeNewsRows.map((item) => {
                  const tagInfo =
                    HOME_NEWS_TAG_LABELS[item.newsTag || 'general'] ?? HOME_NEWS_TAG_LABELS.general;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenNewsSection(item.id)}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#f5efe2]/85 transition-colors cursor-pointer flex items-center gap-2.5 group"
                    >
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase shrink-0 min-w-[46px] text-center ${tagInfo.cls}`}
                      >
                        {lang === 'kr' ? tagInfo.kr : tagInfo.en}
                      </span>
                      <span className="flex-1 min-w-0 text-[13.5px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] truncate">
                        {item.title}
                      </span>
                      <span className="hidden sm:inline-block text-[11px] font-semibold text-[#5a6f86] shrink-0 max-w-[115px] truncate">
                        {item.sourceName}
                      </span>
                      <span className="text-[11px] font-bold text-[#75889c] shrink-0 tabular-nums w-9 text-right">
                        {formatShortDate(item.publishedAt)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 bg-[#faf6ed] border-t border-[#e7dfd0] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold text-[#5a6f86]">
                  {lang === 'kr'
                    ? `총 ${latestNews.length}건`
                    : `${latestNews.length} articles`}
                </span>
                <span className="text-[#cfc5b2]">&bull;</span>
                <a
                  href="https://sports.daum.net/golf/news"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#fff7e6] border border-[#e6c27a] text-[#8a5a00] hover:bg-[#ffefc7] text-[11px] font-extrabold transition-colors"
                >
                  <span>{lang === 'kr' ? '다음 골프 뉴스' : 'Daum Golf'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href="https://sports.news.naver.com/golf/index"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#eefaf3] border border-[#a9dec0] text-[#116b3b] hover:bg-[#dcf4e6] text-[11px] font-extrabold transition-colors"
                >
                  <span>{lang === 'kr' ? '네이버 골프' : 'Naver Golf'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <button
                type="button"
                onClick={() => onOpenNewsSection()}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9b1c22] hover:text-[#0e2847] transition-colors cursor-pointer"
              >
                <span>{lang === 'kr' ? '전체 뉴스 보기' : 'View All News'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* HOME SECTION B: LIVE PRO TOUR LEADERBOARD */}
          <div className="ocgb-card rounded-[9px] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenTourLeaderboard(activeHomeLb?.tourKey)}
                className="flex items-center gap-2 group cursor-pointer hover:text-[#e2c685] transition-colors text-left"
              >
                <Trophy className="w-4 h-4 text-[#e2c685] shrink-0" />
                <h3 className="font-condensed font-bold text-[17px] tracking-[0.06em] uppercase">
                  {lang === 'kr' ? '프로 투어 리더보드' : 'PRO TOUR LEADERBOARD'}
                </h3>
                <ArrowRight className="w-4 h-4 text-[#e2c685] opacity-75 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <div className="flex items-center gap-1 flex-wrap">
                {proLeaderboards.map((lb) => (
                  <button
                    key={lb.tourKey}
                    type="button"
                    onClick={() => setHomeTourKey(lb.tourKey)}
                    className={`px-2 py-0.5 rounded text-[10.5px] font-extrabold transition-colors cursor-pointer ${
                      activeHomeLb?.tourKey === lb.tourKey
                        ? 'bg-[#9b1c22] text-white'
                        : 'bg-white/12 text-white/80 hover:bg-white/22'
                    }`}
                  >
                    {lb.tourKey === 'pga'
                      ? 'PGA'
                      : lb.tourKey === 'lpga'
                        ? 'LPGA'
                        : lb.tourKey === 'kpga'
                          ? 'KPGA'
                          : lb.tourKey === 'klpga'
                            ? 'KLPGA'
                            : 'DP'}
                  </button>
                ))}
              </div>
            </div>

            {activeHomeLb ? (
              <div className="flex-1 flex flex-col">
                <div className="px-4 py-2 bg-[#f8f3e8] border-b border-[#e7dfd0] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-extrabold text-[#0e2847] truncate">
                      {activeHomeLb.eventName}
                    </div>
                    <div className="text-[10.5px] font-bold text-[#5a6f86] uppercase tracking-wider">
                      {activeHomeLb.tourName} &bull; {activeHomeLb.statusText}
                    </div>
                  </div>
                </div>

                <div className="flex-1 px-3 py-1.5 overflow-x-auto">
                  {activeHomeLb.leaders.length === 0 ? (
                    <p className="py-10 text-center text-xs font-semibold text-[#55677d]">
                      {lang === 'kr'
                        ? '현재 공식 투어 대회가 휴식기입니다. 다른 투어를 선택해 보세요.'
                        : 'Between official events. Select PGA or LPGA above.'}
                    </p>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#e5decb] text-[10px] font-bold tracking-wider text-[#55677d] uppercase">
                          <th className="py-1.5 w-9">POS</th>
                          <th className="py-1.5">{lang === 'kr' ? '선수' : 'PLAYER'}</th>
                          <th className="py-1.5 hidden sm:table-cell">{lang === 'kr' ? '국가' : 'CTRY'}</th>
                          <th className="py-1.5 text-right">SCORE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ede6d7]">
                        {activeHomeLb.leaders.slice(0, 8).map((row) => (
                          <tr
                            key={`${activeHomeLb.tourKey}-${row.player}`}
                            className="hover:bg-[#f5efe2]/75"
                          >
                            <td className="py-1.5 text-xs font-extrabold text-[#0e2847]">
                              {row.pos === 1 ? (
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#9b1c22] text-white text-[11px]">
                                  1
                                </span>
                              ) : (
                                row.pos
                              )}
                            </td>
                            <td className="py-1.5 text-[13px] font-bold text-[#0e2847] truncate max-w-[165px]">
                              {row.player}
                            </td>
                            <td className="py-1.5 text-[11px] font-semibold text-[#5a6f86] hidden sm:table-cell">
                              {row.country || '—'}
                            </td>
                            <td
                              className={`py-1.5 text-right text-[13px] font-extrabold tabular-nums ${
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
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-xs font-semibold text-[#55677d]">
                {lang === 'kr' ? '리더보드 데이터를 불러오는 중입니다.' : 'Loading leaderboards...'}
              </div>
            )}

            <div className="px-4 py-2.5 bg-[#faf6ed] border-t border-[#e7dfd0] flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#5a6f86]">
                PGA · LPGA · KPGA · KLPGA · DP
              </span>
              <button
                type="button"
                onClick={() => onOpenTourLeaderboard(activeHomeLb?.tourKey)}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9b1c22] hover:text-[#0e2847] transition-colors cursor-pointer"
              >
                <span>{lang === 'kr' ? '전체 리더보드 보기' : 'Full Leaderboard'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* THE FOUR TEAMS + COASTAL HILLS BACKDROP */}
      <section className="relative pt-3 pb-24 sm:pb-28 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[215px] sm:h-[245px] bg-cover bg-bottom opacity-95"
          style={{ backgroundImage: `url('${assetUrl('/assets/footer-hills.jpg')}')` }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-[105px] h-36 bg-gradient-to-b from-[#f7f2e7] via-[#f7f2e7]/92 to-transparent"
          aria-hidden="true"
        />

        <div className="relative max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
            <div className="xl:col-span-3 pr-2 rounded-lg bg-[#f7f2e7]/70 backdrop-blur-[1px] py-2">
              <span className="block w-8 h-[3px] bg-[#9b1c22] rounded-full mb-2.5" />
              <h2 className="text-[22px] sm:text-[25px] font-extrabold tracking-[0.03em] text-[#0e2847] uppercase leading-tight">
                {tr.overview.theFourTeams}
              </h2>
              <p className="mt-1.5 text-[11px] sm:text-[11.5px] font-bold tracking-[0.08em] text-[#2f455f] uppercase leading-relaxed">
                {tr.overview.fourTeamsSub}
              </p>
            </div>

            <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {teams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => onSelectTeam(team.id)}
                  style={{ borderColor: team.borderColor }}
                  className="group relative text-left rounded-[10px] border-[1.8px] bg-gradient-to-b from-white via-[#fefcf7] to-[#f7f3ea] p-3 pb-2.5 shadow-[0_6px_18px_rgba(14,40,71,0.10)] hover:shadow-[0_10px_26px_rgba(14,40,71,0.18)] hover:-translate-y-1 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between min-h-[138px]"
                >
                  <TeamCardCloudWatermark
                    color={team.cloudTint}
                    className="pointer-events-none absolute right-0 bottom-5 w-32 opacity-75"
                  />

                  <div className="relative z-10 flex items-center gap-2.5">
                    <img
                      src={team.emblem}
                      alt={team.name}
                      className="w-[74px] h-[74px] object-contain shrink-0 transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="min-w-0">
                      <h3
                        style={{ color: team.accentColor }}
                        className="font-condensed italic font-extrabold text-[19px] leading-[1.02] tracking-[0.02em] uppercase"
                      >
                        {team.name.split(' ')[0]}
                        <br />
                        {team.name.split(' ')[1]}
                      </h3>
                      <p
                        style={{ color: team.accentColor }}
                        className="font-kr font-bold text-[15px] mt-1 tracking-wide opacity-90"
                      >
                        {team.koreanName}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 mt-2.5 flex justify-end">
                    <div
                      style={{ backgroundColor: team.pillBg }}
                      className="pill-skew-left text-white pl-4 pr-3 py-1 rounded-r-[4px] text-[10.5px] font-extrabold tracking-[0.08em] uppercase inline-flex items-center gap-1.5 shadow-xs"
                    >
                      {team.badgeText && (
                        <span className="text-[#f1d9a4]">
                          {lang === 'kr' ? '선두' : team.badgeText}
                        </span>
                      )}
                      <span>{team.recordLabel}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
