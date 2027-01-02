import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  DollarSign,
  ExternalLink,
  Flag,
  LayoutGrid,
  ListOrdered,
  MapPin,
  Navigation,
  Search,
  Share2,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { api, type Member, type Team, type TeamId } from '../types/api';
import {
  TALEGA_OPENER_GREEN_FEE_PAID_IDS,
  TALEGA_OPENER_MEMBER_IDS,
  TALEGA_OPENER_META,
  TALEGA_OPENER_ROSTER_BY_TEAM,
  TALEGA_OPENER_TEAM_ORDER,
} from '../data/talegaOpener2027';
import { assetUrl } from '../utils/assetUrl';
import { openBandShare } from '../utils/bandShare';
import { getMemberTier, MEMBER_TIERS, TierIcon } from './PlayersPage';

interface TalegaOpenerSectionProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  onSelectMember: (member: Member) => void;
  onNotify?: (msg: string) => void;
}

const TEAM_HEADER_STYLES: Record<TeamId, { grad: string; border: string; softBg: string; accent: string }> = {
  'white-tigers': {
    grad: 'from-[#0e2847] to-[#1e4473]',
    border: 'border-[#c5d3e3]',
    softBg: 'bg-[#f4f7fb]',
    accent: '#0e2847',
  },
  'blue-dragons': {
    grad: 'from-[#174d82] to-[#2870b3]',
    border: 'border-[#bdd6ee]',
    softBg: 'bg-[#f1f7fd]',
    accent: '#1b5a96',
  },
  'red-phoenix': {
    grad: 'from-[#8c181e] to-[#b52a31]',
    border: 'border-[#e7c4c6]',
    softBg: 'bg-[#fdf4f4]',
    accent: '#9b1c22',
  },
  'black-tortoises': {
    grad: 'from-[#1d2833] to-[#374657]',
    border: 'border-[#cdd4dc]',
    softBg: 'bg-[#f4f6f8]',
    accent: '#1d2833',
  },
};

function getEffectiveHcp(m: Member): number {
  const val = m.ghin?.index ?? m.handicap;
  return Number.isFinite(val) ? val : m.handicap;
}

function isTeamCaptain(m: Member, team?: Team): boolean {
  if (!team) return false;
  return team.captain.trim().toLowerCase() === m.name.trim().toLowerCase();
}

export const TalegaOpenerSection: React.FC<TalegaOpenerSectionProps> = ({
  lang,
  teams,
  members,
  onSelectMember,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<'teams' | 'field'>('teams');
  const [teamFilter, setTeamFilter] = useState<TeamId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [livePaidIds, setLivePaidIds] = useState<Set<string> | null>(null);

  useEffect(() => {
    let active = true;
    void api.getTournamentPaidMemberIds(TALEGA_OPENER_META.tournamentId).then((ids) => {
      if (active && ids !== null) {
        setLivePaidIds(new Set(ids));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const paidIdsSet = livePaidIds ?? TALEGA_OPENER_GREEN_FEE_PAID_IDS;

  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // Resolve all 28 confirmed players from live member records (preserves latest Supabase GHIN & photos)
  const teamLineups = useMemo(() => {
    return TALEGA_OPENER_TEAM_ORDER.map((teamId) => {
      const team = teamMap.get(teamId);
      const ids = TALEGA_OPENER_ROSTER_BY_TEAM[teamId];
      const roster = ids
        .map((id) => memberMap.get(id))
        .filter((m): m is Member => Boolean(m))
        .sort((a, b) => {
          const aCapt = isTeamCaptain(a, team) ? 1 : 0;
          const bCapt = isTeamCaptain(b, team) ? 1 : 0;
          if (aCapt !== bCapt) return bCapt - aCapt;
          return getEffectiveHcp(a) - getEffectiveHcp(b) || a.name.localeCompare(b.name);
        });

      const avgHcp =
        roster.length > 0
          ? roster.reduce((acc, m) => acc + getEffectiveHcp(m), 0) / roster.length
          : 0;
      const ace =
        roster.length > 0
          ? [...roster].sort((a, b) => getEffectiveHcp(a) - getEffectiveHcp(b))[0]
          : null;

      return {
        teamId,
        team,
        roster,
        avgHcp,
        ace,
      };
    });
  }, [teamMap, memberMap]);

  const allEntrants = useMemo(() => {
    return teamLineups
      .flatMap((grp) =>
        grp.roster.map((member) => ({
          member,
          teamId: grp.teamId,
          team: grp.team,
          hcp: getEffectiveHcp(member),
          tier: getMemberTier(getEffectiveHcp(member)),
          isCaptain: isTeamCaptain(member, grp.team),
        })),
      )
      .sort((a, b) => a.hcp - b.hcp || a.member.name.localeCompare(b.member.name));
  }, [teamLineups]);

  const totalCount = allEntrants.length || TALEGA_OPENER_MEMBER_IDS.length;
  const paidCount = useMemo(
    () => allEntrants.filter((e) => paidIdsSet.has(e.member.id)).length,
    [allEntrants, paidIdsSet],
  );
  const topSeed = allEntrants[0] ?? null;
  const lowestAvgTeam = useMemo(() => {
    const valid = teamLineups.filter((g) => g.roster.length > 0);
    if (valid.length === 0) return null;
    return [...valid].sort((a, b) => a.avgHcp - b.avgHcp)[0];
  }, [teamLineups]);

  const fieldAvgHcp = useMemo(() => {
    if (allEntrants.length === 0) return 0;
    return allEntrants.reduce((sum, e) => sum + e.hcp, 0) / allEntrants.length;
  }, [allEntrants]);

  const tierBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of allEntrants) {
      counts.set(e.tier.id, (counts.get(e.tier.id) ?? 0) + 1);
    }
    return MEMBER_TIERS.map((t) => ({ tier: t, count: counts.get(t.id) ?? 0 })).filter(
      (x) => x.count > 0,
    );
  }, [allEntrants]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredFieldRows = useMemo(() => {
    return allEntrants.filter((item) => {
      if (teamFilter !== 'all' && item.teamId !== teamFilter) return false;
      if (!normalizedQuery) return true;
      return (
        item.member.name.toLowerCase().includes(normalizedQuery) ||
        item.member.koreanName.toLowerCase().includes(normalizedQuery) ||
        (item.team?.name.toLowerCase().includes(normalizedQuery) ?? false) ||
        (item.team?.koreanName.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });
  }, [allEntrants, teamFilter, normalizedQuery]);

  const visibleTeamLineups = useMemo(() => {
    return teamLineups
      .filter((g) => teamFilter === 'all' || g.teamId === teamFilter)
      .map((g) => ({
        ...g,
        roster: normalizedQuery
          ? g.roster.filter(
              (m) =>
                m.name.toLowerCase().includes(normalizedQuery) ||
                m.koreanName.toLowerCase().includes(normalizedQuery),
            )
          : g.roster,
      }));
  }, [teamLineups, teamFilter, normalizedQuery]);

  return (
    <section
      id="talega-opener-field"
      className="mb-9 rounded-2xl bg-white border border-[#dfd5c1] shadow-[0_10px_34px_rgba(14,40,71,0.08)] overflow-hidden"
    >
      {/* HERO BANNER: TALEGA SEASON OPENER + GOOGLE MAPS DIRECTIONS + BAND SHARE */}
      <div className="relative overflow-hidden">
        <img
          src={assetUrl('/assets/pelican-hill-card.jpg')}
          alt={TALEGA_OPENER_META.courseName}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(115deg, rgba(9,24,44,0.94) 0%, rgba(15,39,71,0.88) 55%, rgba(120,22,28,0.82) 100%)',
          }}
        />

        <div className="relative px-5 sm:px-7 py-6 sm:py-7 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#9b1c22] text-white text-[10.5px] font-extrabold tracking-[0.12em] uppercase shadow-xs">
                {lang === 'kr' ? '2027 시즌 개막전' : '2027 SEASON OPENER'}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[#f5dda4] text-[11px] font-extrabold">
                <Users className="w-3.5 h-3.5" />
                <span>
                  {lang === 'kr' ? `확정 ${totalCount}명` : `${totalCount} Players Confirmed`}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-100 text-[11px] font-bold">
                <Trophy className="w-3 h-3 text-[#f5dda4]" />
                <span>{TALEGA_OPENER_META.scoringRuleShortEn}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={TALEGA_OPENER_META.venmoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#008CFF] hover:bg-[#0074d9] text-white text-xs font-extrabold shadow-sm transition-colors"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? 'Venmo $139 송금' : 'Pay $139 via Venmo'}</span>
                <ExternalLink className="w-3 h-3 opacity-85" />
              </a>
              <a
                href={TALEGA_OPENER_META.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#f5dda4] hover:bg-[#ffe7b3] text-[#0c2340] text-xs font-extrabold shadow-sm transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? 'Google Maps 길찾기' : 'Google Maps Directions'}</span>
                <ExternalLink className="w-3 h-3 opacity-75" />
              </a>
              <button
                type="button"
                onClick={() => {
                  openBandShare({
                    title:
                      lang === 'kr'
                        ? `1월 Talega 시즌 개막전 출전 명단 (${totalCount}명 확정)`
                        : `Jan Talega Season Opener Entry List (${totalCount} Confirmed)`,
                    summary: `${lang === 'kr' ? TALEGA_OPENER_META.dateKr : TALEGA_OPENER_META.dateEn} · ${TALEGA_OPENER_META.courseName} · ${TALEGA_OPENER_META.firstTeeTime} · ${TALEGA_OPENER_META.greenFee}`,
                    params: { tournament: TALEGA_OPENER_META.tournamentId },
                  });
                  onNotify?.(
                    lang === 'kr' ? 'BAND 공유 창을 열었습니다.' : 'Opened Naver BAND share window.',
                  );
                }}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#03c75a] hover:bg-[#02b150] text-white text-xs font-extrabold shadow-sm transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? 'BAND 공유' : 'Share to BAND'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4">
            <h2
              className={`${
                lang === 'en' ? 'font-editorial italic' : 'font-kr'
              } font-extrabold text-2xl sm:text-3xl tracking-tight leading-snug`}
            >
              {lang === 'kr'
                ? '1월 Talega 시즌 개막전 · 팀별 출격 명단'
                : 'January Talega Season Opener — Official Entry Field'}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-[13px] text-white/85 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#f5dda4]" />
                <span>{lang === 'kr' ? TALEGA_OPENER_META.dateKr : TALEGA_OPENER_META.dateEn}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#f5dda4]" />
                <span>
                  {TALEGA_OPENER_META.courseName} ({TALEGA_OPENER_META.address})
                </span>
              </span>
            </p>
          </div>

          {/* Quick Day-of-Play Info Pills */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#f5dda4]">
                <Clock className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? '체크인 · 첫 티오프' : 'Check-in · First Tee'}</span>
              </div>
              <div className="mt-1 text-xs sm:text-sm font-extrabold text-white">
                {TALEGA_OPENER_META.checkInTime} / {TALEGA_OPENER_META.firstTeeTime}
              </div>
            </div>
            <a
              href={TALEGA_OPENER_META.venmoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-[#008CFF]/25 hover:bg-[#008CFF]/40 backdrop-blur-xs border border-[#7cc4ff]/45 px-3.5 py-2.5 transition-colors block group"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-[#bfe3ff]">
                <span className="inline-flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>{lang === 'kr' ? '그린피 · VENMO 송금' : 'Green Fee · Venmo'}</span>
                </span>
                <ExternalLink className="w-3 h-3 opacity-80 group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2 text-xs sm:text-sm font-extrabold text-white">
                <span>
                  {TALEGA_OPENER_META.greenFee}{' '}
                  <span className="text-[11px] font-bold text-[#d7eeff] underline underline-offset-2">
                    {lang === 'kr' ? '여기로 보내기' : 'Send via Venmo'}
                  </span>
                </span>
                <span className="text-[10.5px] font-extrabold text-emerald-200 tabular-nums shrink-0">
                  Paid {paidCount}/{totalCount}
                </span>
              </div>
            </a>
            <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#f5dda4]">
                <Flag className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? '코스 스펙' : 'Course Spec'}</span>
              </div>
              <div className="mt-1 text-xs sm:text-sm font-extrabold text-white">
                Par {TALEGA_OPENER_META.par} &middot; {TALEGA_OPENER_META.yardage}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#f5dda4]">
                <Users className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? '필드 평균 핸디' : 'Field Avg Index'}</span>
              </div>
              <div className="mt-1 text-xs sm:text-sm font-extrabold text-white tabular-nums">
                HCP {fieldAvgHcp.toFixed(1)} ({totalCount}
                {lang === 'kr' ? '명' : ' players'})
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* OPTION 3: KEY MATCHUP & FIELD HIGHLIGHTS (관전 포인트 4카드) */}
      <div className="px-5 sm:px-7 py-5 bg-[#faf6ee] border-b border-[#e8e0cf]">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-[#9b1c22]" />
          <h3 className="font-condensed font-bold text-sm tracking-[0.1em] uppercase text-[#0e2847]">
            {lang === 'kr' ? '개막전 관전 포인트 · FIELD HIGHLIGHTS' : 'OPENER FIELD HIGHLIGHTS'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Card 1: Confirmed Field & Team Scoring Rule */}
          <div className="rounded-xl bg-white border border-[#e3dac9] p-3.5 flex flex-col justify-between">
            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5a6f86]">
              {lang === 'kr' ? '확정 출전 · 우승팀 선정 방식' : 'CONFIRMED FIELD · TEAM SCORING'}
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-black text-[#0e2847] tabular-nums">
                {totalCount}
                {lang === 'kr' ? '명' : ' Players'}
              </span>
              <span className="text-[11px] font-extrabold text-[#9b1c22]">
                {lang === 'kr'
                  ? '백호 6 · 청룡 8 · 주작 6 · 현무 8'
                  : 'Tigers 6 · Dragons 8 · Phoenix 6 · Tortoises 8'}
              </span>
            </div>
            <div className="mt-1.5 text-[11px] font-bold text-[#0e2847] leading-snug">
              {TALEGA_OPENER_META.scoringRuleEn}
            </div>
          </div>

          {/* Card 2: Top Seed (Lowest Handicap) */}
          {topSeed && (
            <button
              type="button"
              onClick={() => onSelectMember(topSeed.member)}
              className="rounded-xl bg-white border border-[#e3dac9] hover:border-[#9b1c22] p-3.5 text-left flex flex-col justify-between transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9b1c22]">
                  {lang === 'kr' ? '필드 최저 핸디 · TOP SEED' : 'TOP SEED (LOWEST HCP)'}
                </span>
                <Crown className="w-3.5 h-3.5 text-[#b48a3e]" />
              </div>
              <div className="mt-1.5 flex items-center gap-2.5">
                <img
                  src={topSeed.member.profilePhoto}
                  alt={topSeed.member.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-[#d6ccb9] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0e2847] group-hover:text-[#9b1c22] truncate">
                    {topSeed.member.name}
                  </div>
                  <div className="text-[11px] font-bold text-[#5a6f86] flex items-center gap-1.5">
                    {topSeed.team && (
                      <img src={topSeed.team.emblem} alt="" className="w-4 h-4 object-contain" />
                    )}
                    <span>
                      {topSeed.team
                        ? lang === 'kr'
                          ? topSeed.team.koreanName
                          : topSeed.team.name
                        : ''}
                    </span>
                    <span className="text-[#9b1c22] font-black tabular-nums">
                      HCP {topSeed.hcp.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          )}

          {/* Card 3: Lowest Team Avg Handicap */}
          {lowestAvgTeam && lowestAvgTeam.team && (
            <button
              type="button"
              onClick={() =>
                setTeamFilter((prev) =>
                  prev === lowestAvgTeam.teamId ? 'all' : lowestAvgTeam.teamId,
                )
              }
              className="rounded-xl bg-white border border-[#e3dac9] hover:border-[#0e2847] p-3.5 text-left flex flex-col justify-between transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#1b5a96]">
                  {lang === 'kr' ? '팀 평균 핸디 1위' : 'LOWEST TEAM AVG HCP'}
                </span>
                <Trophy className="w-3.5 h-3.5 text-[#b48a3e]" />
              </div>
              <div className="mt-1.5 flex items-center gap-2.5">
                <img
                  src={lowestAvgTeam.team.emblem}
                  alt={lowestAvgTeam.team.name}
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0e2847] truncate">
                    {lang === 'kr'
                      ? `${lowestAvgTeam.team.koreanName} (${lowestAvgTeam.team.name.split(' ')[1]})`
                      : lowestAvgTeam.team.name}
                  </div>
                  <div className="text-[11px] font-bold text-[#5a6f86] tabular-nums">
                    {lang === 'kr' ? '평균' : 'Avg'}{' '}
                    <span className="text-[#0e2847] font-black">
                      {lowestAvgTeam.avgHcp.toFixed(1)}
                    </span>{' '}
                    &middot; {lowestAvgTeam.roster.length}
                    {lang === 'kr' ? '명 출격' : ' players'}
                  </div>
                </div>
              </div>
            </button>
          )}

          {/* Card 4: Tier Distribution */}
          <div className="rounded-xl bg-white border border-[#e3dac9] p-3.5 flex flex-col justify-between">
            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5a6f86]">
              {lang === 'kr' ? '출전자 티어 분포' : 'TIER DISTRIBUTION'}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tierBreakdown.map(({ tier, count }) => (
                <span
                  key={tier.id}
                  style={{ backgroundColor: tier.badgeBg, color: tier.badgeText }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                >
                  <TierIcon tierId={tier.id} className="w-2.5 h-2.5" />
                  <span>{lang === 'kr' ? tier.kr : tier.en}</span>
                  <span className="opacity-90">{count}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4-TEAM POWER COMPARISON BAR + CONTROLS */}
      <div className="px-5 sm:px-7 pt-5 pb-3 space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {teamLineups.map(({ teamId, team, roster, avgHcp, ace }) => {
            if (!team) return null;
            const isSelected = teamFilter === teamId;
            return (
              <button
                key={teamId}
                type="button"
                onClick={() => setTeamFilter((prev) => (prev === teamId ? 'all' : teamId))}
                className={`rounded-xl px-3.5 py-2.5 border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                  isSelected
                    ? 'bg-[#0e2847] text-white border-[#0e2847] shadow-sm'
                    : 'bg-[#fcfaf4] hover:bg-[#f4eee0] border-[#e3dac9] text-[#0e2847]'
                }`}
              >
                <img
                  src={team.emblem}
                  alt={team.name}
                  className="w-8 h-8 object-contain shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold truncate">
                      {lang === 'kr' ? team.koreanName : team.name}
                    </span>
                    <span
                      className={`text-[10.5px] font-black px-1.5 py-0.5 rounded-full ${
                        isSelected ? 'bg-white/20 text-[#f5dda4]' : 'bg-[#0e2847]/8 text-[#9b1c22]'
                      }`}
                    >
                      {roster.length}
                      {lang === 'kr' ? '명' : ''}
                    </span>
                  </div>
                  <div
                    className={`mt-0.5 text-[10.5px] font-semibold truncate tabular-nums ${
                      isSelected ? 'text-white/80' : 'text-[#5a6f86]'
                    }`}
                  >
                    {lang === 'kr' ? '평균' : 'Avg'} {avgHcp.toFixed(1)}
                    {ace ? ` · Ace ${getEffectiveHcp(ace).toFixed(1)}` : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Search + View Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg bg-[#f3ede0] p-1 border border-[#e3dac9]">
              <button
                type="button"
                onClick={() => setViewMode('teams')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-extrabold transition-colors cursor-pointer ${
                  viewMode === 'teams'
                    ? 'bg-[#0e2847] text-white shadow-2xs'
                    : 'text-[#475e77] hover:text-[#0e2847]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? '4팀별 라인업' : '4-Team Lineups'}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('field')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-extrabold transition-colors cursor-pointer ${
                  viewMode === 'field'
                    ? 'bg-[#0e2847] text-white shadow-2xs'
                    : 'text-[#475e77] hover:text-[#0e2847]'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? `전체 핸디캡 순 (${totalCount})` : `Full Field (${totalCount})`}</span>
              </button>
            </div>

            {teamFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setTeamFilter('all')}
                className="text-xs font-extrabold text-[#9b1c22] hover:underline cursor-pointer"
              >
                {lang === 'kr' ? '전체 4팀 보기' : 'Show All 4 Teams'}
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-[#6b7d91] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'kr' ? '출전자 이름 검색...' : 'Search player name...'}
              className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-lg bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] text-xs font-semibold text-[#0e2847] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* OPTION 1 CORE: 2×2 4-TEAM LINEUP BOARD (OR FULL FIELD TABLE) */}
      <div className="px-5 sm:px-7 pb-6 pt-2">
        {viewMode === 'teams' ? (
          <div
            className={`grid grid-cols-1 ${
              visibleTeamLineups.length > 1 ? 'md:grid-cols-2' : ''
            } gap-4`}
          >
            {visibleTeamLineups.map(({ teamId, team, roster, avgHcp }) => {
              if (!team) return null;
              const style = TEAM_HEADER_STYLES[teamId];
              return (
                <div
                  key={teamId}
                  className={`rounded-2xl border ${style.border} bg-white overflow-hidden shadow-2xs flex flex-col`}
                >
                  {/* Team Header */}
                  <div
                    className={`bg-gradient-to-r ${style.grad} text-white px-4 py-3 flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-white/95 p-1 flex items-center justify-center shrink-0 shadow-xs">
                        <img
                          src={team.emblem}
                          alt={team.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm sm:text-base leading-tight truncate">
                          {lang === 'kr' ? `${team.koreanName} (${team.name})` : team.name}
                        </div>
                        <div className="text-[11px] text-white/80 font-semibold">
                          {lang === 'kr' ? `캡틴 ${team.captain}` : `Captain: ${team.captain}`}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[#f5dda4] text-xs font-extrabold">
                        {roster.length}
                        {lang === 'kr' ? '명' : ' players'}
                      </div>
                      <div className="text-[10.5px] font-bold text-white/80 mt-0.5 tabular-nums">
                        {lang === 'kr' ? '평균 HCP' : 'Avg HCP'} {avgHcp.toFixed(1)}
                      </div>
                    </div>
                  </div>

                  {/* Team Roster Rows */}
                  {roster.length === 0 ? (
                    <div className="py-8 text-center text-xs font-semibold text-[#7a8b9d]">
                      {lang === 'kr' ? '검색 결과가 없습니다.' : 'No matching players.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#f0e9da]">
                      {roster.map((m, idx) => {
                        const hcp = getEffectiveHcp(m);
                        const tier = getMemberTier(hcp);
                        const captain = isTeamCaptain(m, team);
                        const isPaid = paidIdsSet.has(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onSelectMember(m)}
                            className="w-full px-4 py-2.5 hover:bg-[#faf6ee] transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-5 text-center text-[11px] font-extrabold text-[#7a8b9d] tabular-nums shrink-0">
                                {idx + 1}
                              </span>
                              <img
                                src={m.profilePhoto}
                                alt={m.name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full object-cover border border-[#dfd5c1] bg-[#f4efe4] shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs sm:text-[13.5px] font-extrabold text-[#0e2847] group-hover:text-[#9b1c22] truncate transition-colors">
                                    {m.name}
                                  </span>
                                  {captain && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#f5dda4] text-[#0c2340] text-[9px] font-black uppercase shrink-0">
                                      <Crown className="w-2.5 h-2.5" />
                                      <span>CAPT</span>
                                    </span>
                                  )}
                                  {isPaid && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[9.5px] font-extrabold shrink-0">
                                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                      <span>Green Fee Paid</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                style={{ backgroundColor: tier.badgeBg, color: tier.badgeText }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold"
                              >
                                <TierIcon tierId={tier.id} className="w-2.5 h-2.5" />
                                <span className="hidden sm:inline">
                                  {lang === 'kr' ? tier.kr : tier.en}
                                </span>
                              </span>
                              <span className="w-11 text-right text-xs sm:text-[13px] font-black text-[#0e2847] tabular-nums">
                                {hcp.toFixed(1)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* FULL 28-PLAYER FIELD SORTED BY HANDICAP INDEX */
          <div className="rounded-2xl border border-[#e3dac9] overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0e2847] text-white text-[11px] font-extrabold uppercase tracking-wider">
                    <th className="py-2.5 pl-4 pr-2 w-12">#</th>
                    <th className="py-2.5 px-2">{lang === 'kr' ? '선수' : 'Player'}</th>
                    <th className="py-2.5 px-2">{lang === 'kr' ? '팀' : 'Team'}</th>
                    <th className="py-2.5 px-2">{lang === 'kr' ? '티어' : 'Tier'}</th>
                    <th className="py-2.5 pl-2 pr-4 text-right">GHIN Index</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efe8d8]">
                  {filteredFieldRows.map((row, idx) => (
                    <tr
                      key={row.member.id}
                      onClick={() => onSelectMember(row.member)}
                      className="hover:bg-[#faf6ee] transition-colors cursor-pointer group"
                    >
                      <td className="py-2.5 pl-4 pr-2 text-xs font-black text-[#5a6f86] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={row.member.profilePhoto}
                            alt={row.member.name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover border border-[#dfd5c1] shrink-0"
                          />
                          <span className="text-xs sm:text-sm font-extrabold text-[#0e2847] group-hover:text-[#9b1c22]">
                            {row.member.name}
                          </span>
                          {row.isCaptain && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#f5dda4] text-[#0c2340] text-[9px] font-black uppercase">
                              <Crown className="w-2.5 h-2.5" />
                              CAPT
                            </span>
                          )}
                          {paidIdsSet.has(row.member.id) && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[9.5px] font-extrabold shrink-0">
                              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                              <span>Green Fee Paid</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        {row.team && (
                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#354c66]">
                            <img src={row.team.emblem} alt="" className="w-5 h-5 object-contain" />
                            <span>{lang === 'kr' ? row.team.koreanName : row.team.name}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          style={{ backgroundColor: row.tier.badgeBg, color: row.tier.badgeText }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                        >
                          <TierIcon tierId={row.tier.id} className="w-2.5 h-2.5" />
                          <span>{lang === 'kr' ? row.tier.kr : row.tier.en}</span>
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right text-sm font-black text-[#0e2847] tabular-nums">
                        {row.hcp.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="mt-3 text-[11px] font-medium text-[#6b7d91] text-center">
          {lang === 'kr'
            ? `선수 이름을 클릭하면 프로필 사진과 WITB(장비 구성)를 바로 확인할 수 있습니다 · ${TALEGA_OPENER_META.scoringRuleEn}`
            : `Click any player to view their profile & WITB · ${TALEGA_OPENER_META.scoringRuleEn}`}
        </p>
      </div>
    </section>
  );
};
